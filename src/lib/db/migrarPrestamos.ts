import { createCollection } from "./collection";
import { clavePersona, idCategoriaSistema, redondear } from "./meDeben";
import { NOMBRE_CATEGORIA_PRESTAMO } from "./seed";
import { eliminarRaw, escribirRaw, leerRaw } from "./storage";
import { transaccionesRepo } from "./transacciones";
import type { Prestamo, Transaccion } from "./types";
import { generarId } from "./uuid";
import { esPrestamo } from "./validators";

const KEY_VIEJA = "prestamos";
const KEY_RESPALDO = "prestamos-respaldo";

const prestamosViejos = createCollection<Prestamo>(KEY_VIEJA, esPrestamo);

/**
 * Migra datos del store Zustand (`prestamos-store`, el formato más viejo de
 * todos) a la colección `prestamos`, que después toma `migrarPrestamosAPersonas`.
 */
export function migrarPrestamosZustand(): void {
  if (typeof window === "undefined") return;
  if (prestamosViejos.getAll().length > 0) return;

  const raw = window.localStorage.getItem("prestamos-store");
  if (!raw) return;

  try {
    const parseado = JSON.parse(raw) as {
      state?: {
        prestamos?: Array<{
          id: string;
          persona: string;
          monto: number;
          billeteraId?: string;
          descripcion?: string;
          fecha: string;
          montoPagado?: number;
          estado?: string;
        }>;
      };
    };

    const viejos = parseado.state?.prestamos ?? [];
    const pendientes = viejos.filter((p) => p.estado !== "pagado");
    if (pendientes.length === 0) {
      window.localStorage.removeItem("prestamos-store");
      return;
    }

    const billeteraFallback = pendientes.find((p) => p.billeteraId)?.billeteraId ?? "";
    let categoriaId: string;
    try {
      categoriaId = idCategoriaSistema(NOMBRE_CATEGORIA_PRESTAMO);
    } catch {
      return;
    }

    for (const p of pendientes) {
      const billeteraId = p.billeteraId || billeteraFallback;
      if (!billeteraId) continue;

      const transaccion = transaccionesRepo.crear({
        monto: p.monto,
        tipo: "gasto",
        billeteraId,
        categoriaId,
        descripcion: `Préstamo a ${p.persona}`,
        fecha: p.fecha,
      });

      prestamosViejos.create({
        persona: p.persona,
        monto: p.monto,
        montoPagado: p.montoPagado ?? 0,
        billeteraId,
        transaccionId: transaccion.id,
        descripcion: p.descripcion?.trim() ?? "",
        fecha: p.fecha,
        creadoEn: Date.now(),
      });
    }

    window.localStorage.removeItem("prestamos-store");
  } catch (error) {
    console.error("[prestamos] No se pudo migrar el store viejo:", error);
  }
}

/** Cobros (de los más nuevos a los más viejos) que suman exactamente `objetivo`, o null si no hay forma. */
function elegirCobros(cobros: Transaccion[], objetivo: number): Transaccion[] | null {
  const candidatos = cobros.slice(0, 16); // tope para que la búsqueda sea siempre instantánea
  function buscar(desde: number, resto: number): Transaccion[] | null {
    if (resto === 0) return [];
    for (let i = desde; i < candidatos.length; i++) {
      if (candidatos[i].monto > resto) continue;
      const siguiente = buscar(i + 1, redondear(resto - candidatos[i].monto));
      if (siguiente) return [candidatos[i], ...siguiente];
    }
    return null;
  }
  return buscar(0, redondear(objetivo));
}

/**
 * Pasa los préstamos pendientes del formato viejo (colección `prestamos`, uno
 * por préstamo) al nuevo: un saldo por persona calculado desde las
 * transacciones. NO toca el saldo de ninguna cuenta: esa plata ya se movió.
 *
 * Es idempotente (al terminar borra la colección vieja) y también corre
 * después de importar un backup viejo. Lo original queda en `prestamos-respaldo`.
 */
export function migrarPrestamosAPersonas(): void {
  const raw = leerRaw(KEY_VIEJA);
  if (!raw) return;

  try {
    const parseado: unknown = JSON.parse(raw);
    const prestamos: Prestamo[] = Array.isArray(parseado) ? parseado.filter(esPrestamo) : [];
    const categoriaId = idCategoriaSistema(NOMBRE_CATEGORIA_PRESTAMO);
    const transacciones = transaccionesRepo.getAll().map((t) => ({ ...t }));

    for (const p of prestamos) {
      const pendiente = redondear(p.monto - p.montoPagado);
      if (pendiente <= 0) continue;

      const persona = p.persona.trim() || "Sin nombre";
      const original = transacciones.find((t) => t.id === p.transaccionId && !t.persona);
      const cobros = transacciones
        .filter(
          (t) =>
            !t.persona &&
            t.categoriaId === categoriaId &&
            t.tipo === "ingreso" &&
            t.fecha >= p.fecha &&
            clavePersona(t.descripcion) === clavePersona(`Cobro préstamo: ${p.persona}`)
        )
        .reverse();
      const elegidos = elegirCobros(cobros, p.montoPagado);

      if (original && original.monto === p.monto && elegidos) {
        // Caso normal: se conserva el detalle completo (lo que diste y lo que te devolvió).
        original.persona = persona;
        original.descripcion = p.descripcion;
        for (const cobro of elegidos) {
          cobro.persona = persona;
          cobro.descripcion = "";
        }
        continue;
      }

      // No se puede reconstruir el detalle: se conserva sólo lo que falta
      // devolver. Todo se escribe sin pasar por `crear`, así las cuentas no cambian.
      const nueva: Transaccion = {
        id: generarId(),
        monto: pendiente,
        tipo: "gasto",
        billeteraId: p.billeteraId,
        categoriaId,
        descripcion: p.descripcion,
        fecha: p.fecha,
        creadoEn: p.creadoEn ?? 0,
        persona,
      };
      if (original && original.monto > pendiente) {
        original.monto = redondear(original.monto - pendiente);
      } else if (original) {
        transacciones.splice(transacciones.indexOf(original), 1);
      }
      transacciones.push(nueva);
    }

    if (!escribirRaw(KEY_RESPALDO, raw)) return;
    if (!transaccionesRepo.replaceAll(transacciones)) return;
    eliminarRaw(KEY_VIEJA);
  } catch (error) {
    console.error("[me-deben] No se pudieron migrar los préstamos viejos:", error);
  }
}
