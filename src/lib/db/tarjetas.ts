import { fechaEnMes, hoyISO, sumarMeses } from "@/lib/format";
import { billeterasRepo } from "./billeteras";
import { todoONada } from "./storage";
import { transaccionesRepo } from "./transacciones";
import type { Billetera, DatosTarjeta, TipoTransaccion, Transaccion } from "./types";
import { generarId } from "./uuid";

/**
 * Tarjetas de crédito.
 *
 * Una tarjeta es una cuenta con `tarjeta` (día de cierre y de vencimiento).
 * Una compra genera una transacción POR CUOTA, con la fecha en que vence el
 * resumen que la incluye: así cada cuota cuenta como gasto en el mes en que se
 * paga, sin casos especiales en los totales ni en Estadísticas.
 *
 * Pagar el resumen es una transferencia de una cuenta a la tarjeta: no vuelve a
 * contar como gasto. Un resumen se identifica por el mes en que vence ("YYYY-MM").
 */
export type CuentaTarjeta = Billetera & { tarjeta: DatosTarjeta };

export const MAX_CUOTAS = 60;

export function esTarjeta(b: Billetera | undefined): b is CuentaTarjeta {
  return b?.tarjeta !== undefined;
}

function redondear(monto: number): number {
  return Math.round(monto * 100) / 100;
}

/** Mes en que vence el resumen donde entra una compra hecha en `fecha`. */
export function mesDeResumen(fecha: string, { cierre, vencimiento }: DatosTarjeta): string {
  const mes = fecha.slice(0, 7);
  const mesDeCierre = fecha <= fechaEnMes(mes, cierre) ? mes : sumarMeses(mes, 1);
  return vencimiento > cierre ? mesDeCierre : sumarMeses(mesDeCierre, 1);
}

export function fechasDeResumen(mes: string, { cierre, vencimiento }: DatosTarjeta) {
  return {
    cierre: fechaEnMes(vencimiento > cierre ? mes : sumarMeses(mes, -1), cierre),
    vencimiento: fechaEnMes(mes, vencimiento),
  };
}

/** Reparte el total en cuotas de dos decimales; lo que sobra del redondeo va en la primera. */
export function dividirEnCuotas(total: number, cuotas: number): number[] {
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / cuotas);
  return Array.from({ length: cuotas }, (_, i) => (base + (i === 0 ? centavos - base * cuotas : 0)) / 100);
}

export interface Resumen {
  mes: string;
  cuotas: Transaccion[];
  total: number;
  pagado: number;
  pendiente: number;
}

/** Resúmenes de una tarjeta que tienen algo, del más viejo al más nuevo. */
export function resumenesDeTarjeta(transacciones: Transaccion[], tarjetaId: string): Resumen[] {
  const porMes = new Map<string, Resumen>();
  const resumen = (mes: string) => {
    let r = porMes.get(mes);
    if (!r) porMes.set(mes, (r = { mes, cuotas: [], total: 0, pagado: 0, pendiente: 0 }));
    return r;
  };
  for (const t of transacciones) {
    if (t.billeteraId !== tarjetaId) continue;
    if (t.compra && !t.yaPagada) {
      const r = resumen(t.fecha.slice(0, 7));
      r.cuotas.push(t);
      r.total = redondear(r.total + t.monto);
    } else if (t.resumen && t.tipo === "ingreso") {
      const r = resumen(t.resumen.mes);
      r.pagado = redondear(r.pagado + t.monto);
    }
  }
  const lista = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  lista.forEach((r) => (r.pendiente = Math.max(0, redondear(r.total - r.pagado))));
  return lista;
}

export interface DatosDeMovimiento {
  tipo: TipoTransaccion;
  monto: number; // en una compra con tarjeta, el total
  billeteraId: string;
  categoriaId: string;
  descripcion: string;
  fecha: string; // en una compra con tarjeta, el día de la compra
  cuotas?: number;
}

/** Todas las cuotas de la compra a la que pertenece `t`, en orden. */
export function cuotasDeCompra(t: Transaccion): Transaccion[] {
  const id = t.compra?.id;
  if (!id) return [];
  return transaccionesRepo
    .getAll()
    .filter((o) => o.compra?.id === id)
    .sort((a, b) => a.compra!.cuota - b.compra!.cuota);
}

/** Cuántas cuotas de una compra caen en resúmenes que ya vencieron y se dan por pagados. */
function mesesYaPagos(tarjeta: CuentaTarjeta, meses: string[]): Set<string> {
  const conDeuda = new Set(
    resumenesDeTarjeta(transaccionesRepo.getAll(), tarjeta.id)
      .filter((r) => r.pendiente > 0)
      .map((r) => r.mes)
  );
  const hoy = hoyISO();
  return new Set(
    meses.filter((m) => fechasDeResumen(m, tarjeta.tarjeta).vencimiento < hoy && !conDeuda.has(m))
  );
}

export interface PlanDeCompra {
  montos: number[];
  meses: string[];
  yaPagas: number;
}

/** Cómo quedaría repartida una compra, para mostrarlo antes de guardar. */
export function planificarCompra(
  tarjeta: CuentaTarjeta,
  monto: number,
  cuotas: number,
  fecha: string
): PlanDeCompra {
  const primero = mesDeResumen(fecha, tarjeta.tarjeta);
  const meses = Array.from({ length: cuotas }, (_, i) => sumarMeses(primero, i));
  return { montos: dividirEnCuotas(monto, cuotas), meses, yaPagas: mesesYaPagos(tarjeta, meses).size };
}

function crearCompra(
  tarjeta: CuentaTarjeta,
  datos: DatosDeMovimiento,
  anteriores: Transaccion[] = []
): void {
  const cuotas = datos.cuotas ?? 1;
  if (datos.tipo !== "gasto") throw new Error("En una tarjeta sólo se cargan gastos.");
  if (!Number.isInteger(cuotas) || cuotas < 1 || cuotas > MAX_CUOTAS) {
    throw new Error(`Las cuotas van de 1 a ${MAX_CUOTAS}.`);
  }
  if (!Number.isFinite(datos.monto) || datos.monto * 100 < cuotas) {
    throw new Error("El monto debe ser un número mayor a 0.");
  }
  const { montos, meses } = planificarCompra(tarjeta, datos.monto, cuotas, datos.fecha);
  const pagos = mesesYaPagos(tarjeta, meses);
  const id = generarId();
  const creadoEn = anteriores[0]?.creadoEn ?? Date.now();

  // Al editar, una cuota que sigue en el mismo resumen conserva si estaba dada por paga.
  const previa = new Map(
    anteriores
      .filter((t) => t.billeteraId === tarjeta.id)
      .map((t) => [t.fecha.slice(0, 7), t.yaPagada === true])
  );

  meses.forEach((mes, i) => {
    transaccionesRepo.crear({
      monto: montos[i],
      tipo: "gasto",
      billeteraId: tarjeta.id,
      categoriaId: datos.categoriaId,
      descripcion: datos.descripcion,
      fecha: fechasDeResumen(mes, tarjeta.tarjeta).vencimiento,
      creadoEn,
      compra: { id, cuota: i + 1, cuotas, fecha: datos.fecha },
      ...(previa.get(mes) ?? pagos.has(mes) ? { yaPagada: true } : {}),
    });
  });
}

/** Carga un gasto o ingreso; si la cuenta es una tarjeta, lo reparte en cuotas. */
export function guardarMovimiento(datos: DatosDeMovimiento): void {
  todoONada(() => {
    const cuenta = billeterasRepo.getById(datos.billeteraId);
    if (esTarjeta(cuenta)) {
      crearCompra(cuenta, datos);
      return;
    }
    const { cuotas: _, ...simple } = datos;
    transaccionesRepo.crear(simple);
  });
}

/** Edita un movimiento. Si es o pasa a ser una compra con tarjeta, se rehacen todas sus cuotas. */
export function editarMovimiento(t: Transaccion, datos: DatosDeMovimiento): void {
  todoONada(() => {
    const cuenta = billeterasRepo.getById(datos.billeteraId);
    const { cuotas: _, ...simple } = datos;
    if (!t.compra && !esTarjeta(cuenta)) {
      transaccionesRepo.actualizar(t.id, simple);
      return;
    }
    const anteriores = t.compra ? cuotasDeCompra(t) : [t];
    // Si no cambió nada que mueva las fechas, las cuotas quedan en el mes que estaban
    // (aunque después se hayan cambiado los días de cierre y vencimiento).
    if (
      t.compra &&
      esTarjeta(cuenta) &&
      datos.tipo === "gasto" &&
      datos.billeteraId === t.billeteraId &&
      datos.fecha === t.compra.fecha &&
      (datos.cuotas ?? 1) === anteriores.length
    ) {
      const montos = dividirEnCuotas(datos.monto, anteriores.length);
      anteriores.forEach((a, i) =>
        transaccionesRepo.actualizar(a.id, {
          monto: montos[i],
          categoriaId: datos.categoriaId,
          descripcion: datos.descripcion,
        })
      );
      return;
    }
    anteriores.forEach((a) => transaccionesRepo.eliminar(a.id));
    if (esTarjeta(cuenta)) crearCompra(cuenta, datos, anteriores);
    else transaccionesRepo.crear({ ...simple, creadoEn: anteriores[0]?.creadoEn ?? Date.now() });
  });
}
