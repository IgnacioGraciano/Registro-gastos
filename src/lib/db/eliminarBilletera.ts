import { billeterasRepo } from "./billeteras";
import { suscripcionesRepo } from "./suscripciones";
import { transaccionesRepo } from "./transacciones";

/**
 * Si la cuenta NO se puede eliminar, devuelve el motivo (para mostrarlo en
 * la UI); si se puede, devuelve null.
 *
 * Se bloquea cuando hay una suscripción que depende de la cuenta: el débito
 * automático fallaría en silencio en cada apertura de la app. Lo que te deben
 * no la bloquea: el saldo es de la persona y puede volver a cualquier cuenta.
 */
export function motivoNoSePuedeEliminarBilletera(id: string): string | null {
  const suscripciones = suscripcionesRepo.getAll().filter((s) => s.billeteraId === id);
  if (suscripciones.length > 0) {
    const nombres = suscripciones.map((s) => s.nombre).join(", ");
    return `Esta cuenta tiene suscripciones que se debitan de ella (${nombres}). Pasalas a otra cuenta o eliminalas antes de borrarla.`;
  }

  return null;
}

/** Cantidad de movimientos del historial que pertenecen a la cuenta. */
export function contarMovimientosDeBilletera(id: string): number {
  return transaccionesRepo.getAll().filter((t) => t.billeteraId === id).length;
}

/** Elimina la cuenta sólo si nada vivo depende de ella; si no, lanza un Error con el motivo. */
export function eliminarBilleteraSegura(id: string): boolean {
  const motivo = motivoNoSePuedeEliminarBilletera(id);
  if (motivo) throw new Error(motivo);
  return billeterasRepo.eliminar(id);
}
