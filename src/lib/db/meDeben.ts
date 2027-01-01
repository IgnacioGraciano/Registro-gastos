import { billeterasRepo } from "./billeteras";
import { categoriasRepo } from "./categorias";
import { compararRecientePrimero } from "./orden";
import {
  NOMBRE_CATEGORIA_GANANCIA_PRESTAMO,
  NOMBRE_CATEGORIA_PERDIDA_PRESTAMO,
  NOMBRE_CATEGORIA_PRESTAMO,
} from "./seed";
import { transaccionesRepo } from "./transacciones";
import { todoONada } from "./storage";
import type { Transaccion } from "./types";
import { generarId } from "./uuid";

/**
 * "Me deben": plata que le das a alguien y que después te devuelve.
 *
 * No hay una colección aparte: el saldo de cada persona se CALCULA a partir
 * de las transacciones que llevan su nombre en `Transaccion.persona`, así
 * nunca puede quedar desincronizado de las cuentas. Usa las categorías de
 * sistema de los viejos préstamos:
 *
 * - "Préstamo": lo que le das (gasto) y lo que te devuelve (ingreso). Mueve
 *   el saldo de la cuenta pero NO cuenta en los totales.
 * - "Ganancia de préstamo": lo que te devuelven de más. Sí cuenta como ingreso.
 * - "Pérdida de préstamo": lo que no te van a devolver. Sí cuenta como gasto.
 */
export interface PersonaConSaldo {
  /** Nombre normalizado: "Mamá", "mama" y " MAMÁ " son la misma persona. */
  clave: string;
  nombre: string;
  /** Lo que todavía te debe. */
  saldo: number;
  /** Lo que se muestra en su detalle, más reciente primero. */
  movimientos: Transaccion[];
}

export function clavePersona(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function redondear(monto: number): number {
  return Math.round(monto * 100) / 100;
}

export function idCategoriaSistema(nombre: string): string {
  const categoria = categoriasRepo.getAll().find((c) => c.nombre === nombre);
  if (!categoria) throw new Error(`Falta la categoría de sistema "${nombre}". Recargá la app.`);
  return categoria.id;
}

/** Todas las personas con las que hubo movimientos: primero las que más te deben. */
export function agruparPorPersona(transacciones: Transaccion[]): PersonaConSaldo[] {
  const categorias = categoriasRepo.getAll();
  const idCapital = categorias.find((c) => c.nombre === NOMBRE_CATEGORIA_PRESTAMO)?.id;
  const idGanancia = categorias.find((c) => c.nombre === NOMBRE_CATEGORIA_GANANCIA_PRESTAMO)?.id;
  const personas = new Map<string, PersonaConSaldo>();

  for (const t of transacciones) {
    if (!t.persona) continue;
    const esCapital = t.categoriaId === idCapital;
    if (!esCapital && t.categoriaId !== idGanancia) continue;

    const clave = clavePersona(t.persona);
    let persona = personas.get(clave);
    if (!persona) {
      persona = { clave, nombre: t.persona, saldo: 0, movimientos: [] };
      personas.set(clave, persona);
    }
    persona.movimientos.push(t);
    if (esCapital) {
      persona.saldo = redondear(persona.saldo + (t.tipo === "gasto" ? t.monto : -t.monto));
    }
  }

  const lista = [...personas.values()];
  lista.forEach((p) => p.movimientos.sort(compararRecientePrimero));
  return lista.sort((a, b) => b.saldo - a.saldo || a.nombre.localeCompare(b.nombre));
}

function buscarPersona(nombre: string): PersonaConSaldo | undefined {
  const clave = clavePersona(nombre);
  return agruparPorPersona(transaccionesRepo.getAll()).find((p) => p.clave === clave);
}

interface DatosMovimiento {
  persona: string;
  monto: number;
  billeteraId: string;
  fecha: string;
  descripcion?: string;
}

/** Le diste plata a alguien: sale de la cuenta y sube lo que te debe. */
export function registrarEntrega(datos: DatosMovimiento): void {
  const nombre = datos.persona.trim().replace(/\s+/g, " ");
  if (!nombre) throw new Error("Ingresá el nombre de la persona.");

  transaccionesRepo.crear({
    monto: datos.monto,
    tipo: "gasto",
    billeteraId: datos.billeteraId,
    categoriaId: idCategoriaSistema(NOMBRE_CATEGORIA_PRESTAMO),
    descripcion: datos.descripcion?.trim() ?? "",
    fecha: datos.fecha,
    persona: buscarPersona(nombre)?.nombre ?? nombre,
  });
}

/**
 * Te devolvieron plata: entra a la cuenta elegida y baja lo que te debe. Si
 * te devuelven de más, la diferencia se registra aparte como ingreso real.
 */
export function registrarDevolucion(datos: DatosMovimiento): void {
  return todoONada(() => {
    const persona = buscarPersona(datos.persona);
    if (!persona || persona.saldo <= 0) throw new Error("Esa persona no te debe plata.");

    const capital = Math.min(datos.monto, persona.saldo);
    const deMas = redondear(datos.monto - capital);
    const comun = {
      tipo: "ingreso" as const,
      billeteraId: datos.billeteraId,
      fecha: datos.fecha,
      persona: persona.nombre,
    };
    const idCapital = idCategoriaSistema(NOMBRE_CATEGORIA_PRESTAMO);
    const idGanancia = idCategoriaSistema(NOMBRE_CATEGORIA_GANANCIA_PRESTAMO);

    transaccionesRepo.crear({
      ...comun,
      monto: capital,
      categoriaId: idCapital,
      descripcion: datos.descripcion?.trim() ?? "",
    });
    if (deMas > 0) {
      transaccionesRepo.crear({
        ...comun,
        monto: deMas,
        categoriaId: idGanancia,
        descripcion: `${persona.nombre} te devolvió de más`,
      });
    }
  });
}

/**
 * Lo que falta no te lo van a devolver: pasa a ser un gasto real.
 *
 * Esa plata ya salió de la cuenta cuando la diste, así que se crean dos patas
 * que se compensan (una cierra la deuda, la otra es el gasto) y el saldo de
 * la cuenta no cambia. Comparten `perdidaId` para editarse/borrarse juntas.
 */
export function pasarAGasto(nombre: string, fecha: string): void {
  return todoONada(() => {
    const persona = buscarPersona(nombre);
    if (!persona || persona.saldo <= 0) throw new Error("Esa persona no te debe plata.");

    const billeteraId =
      persona.movimientos.find((m) => m.tipo === "gasto" && billeterasRepo.getById(m.billeteraId))
        ?.billeteraId ?? billeterasRepo.getAll().find((b) => !b.tarjeta)?.id;
    if (!billeteraId) throw new Error("Creá una cuenta antes de pasarlo a gasto.");

    const idCapital = idCategoriaSistema(NOMBRE_CATEGORIA_PRESTAMO);
    const idPerdida = idCategoriaSistema(NOMBRE_CATEGORIA_PERDIDA_PRESTAMO);
    const comun = {
      monto: persona.saldo,
      billeteraId,
      fecha,
      persona: persona.nombre,
      perdidaId: generarId(),
    };
    transaccionesRepo.crear({ ...comun, tipo: "ingreso", categoriaId: idCapital });
    transaccionesRepo.crear({
      ...comun,
      tipo: "gasto",
      categoriaId: idPerdida,
      descripcion: `${persona.nombre} no lo devolvió`,
    });
  });
}

/** La otra pata de un "pasado a gasto", si `t` es una de ellas. */
export function buscarParPerdida(t: Transaccion): Transaccion | undefined {
  if (!t.perdidaId) return undefined;
  return transaccionesRepo.getAll().find((o) => o.id !== t.id && o.perdidaId === t.perdidaId);
}

/** Borra un movimiento del detalle de una persona y revierte su efecto en la cuenta. */
export function eliminarMovimientoPersona(id: string): void {
  return todoONada(() => {
    const t = transaccionesRepo.getById(id);
    if (!t?.persona) return;

    const esEntrega =
      t.tipo === "gasto" && t.categoriaId === idCategoriaSistema(NOMBRE_CATEGORIA_PRESTAMO);
    const saldo = buscarPersona(t.persona)?.saldo ?? 0;
    if (esEntrega && redondear(saldo - t.monto) < 0) {
      throw new Error("Ya te devolvió parte de esa plata. Eliminá primero la devolución.");
    }

    const par = buscarParPerdida(t);
    transaccionesRepo.eliminar(t.id);
    if (par) transaccionesRepo.eliminar(par.id);
  });
}

/** Cambia monto y/o fecha de un "pasado a gasto" en sus dos patas. */
export function actualizarPerdida(id: string, cambios: { monto: number; fecha: string }): void {
  return todoONada(() => {
    const t = transaccionesRepo.getById(id);
    const par = t && buscarParPerdida(t);
    if (!t?.persona || !par) throw new Error("No se encontró el movimiento.");

    const maximo = redondear((buscarPersona(t.persona)?.saldo ?? 0) + t.monto);
    if (cambios.monto > maximo) {
      throw new Error("No puede ser más de lo que te debía.");
    }
    if (!billeterasRepo.getById(t.billeteraId)) {
      throw new Error("La cuenta de este movimiento ya no existe: no se puede editar, sólo eliminar.");
    }
    transaccionesRepo.actualizar(t.id, cambios);
    transaccionesRepo.actualizar(par.id, cambios);
  });
}
