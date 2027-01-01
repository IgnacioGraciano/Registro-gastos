// Punto único de entrada al motor de persistencia local.
// Importar siempre desde "@/lib/db", nunca directo de los archivos internos.

export type {
  Billetera,
  Categoria,
  DatosTarjeta,
  FrecuenciaSuscripcion,
  Identificable,
  Presupuesto,
  Suscripcion,
  TipoCategoria,
  TipoTransaccion,
  Transaccion,
} from "./types";

export { billeterasRepo } from "./billeteras";
export { categoriasRepo } from "./categorias";
export { transaccionesRepo } from "./transacciones";
export { suscripcionesRepo } from "./suscripciones";
export { presupuestosRepo } from "./presupuestos";
export {
  actualizarPerdida,
  agruparPorPersona,
  clavePersona,
  eliminarMovimientoPersona,
  pasarAGasto,
  registrarDevolucion,
  registrarEntrega,
} from "./meDeben";
export type { PersonaConSaldo } from "./meDeben";
export { migrarPrestamosAPersonas, migrarPrestamosZustand } from "./migrarPrestamos";
export {
  actualizarTransferencia,
  eliminarMovimiento,
  esTransferencia,
  pagarResumen,
  registrarTransferencia,
} from "./transferencias";
export {
  cuotasDeCompra,
  editarMovimiento,
  esTarjeta,
  fechasDeResumen,
  guardarMovimiento,
  MAX_CUOTAS,
  planificarCompra,
  resumenesDeTarjeta,
} from "./tarjetas";
export type { CuentaTarjeta, Resumen } from "./tarjetas";
export {
  contarMovimientosDeCategoria,
  eliminarCategoriaSegura,
  motivoNoSePuedeEliminarCategoria,
} from "./eliminarCategoria";
export {
  contarMovimientosDeBilletera,
  eliminarBilleteraSegura,
  motivoNoSePuedeEliminarBilletera,
} from "./eliminarBilletera";
export {
  EVENTO_CAMBIO,
  EVENTO_SOLO_LECTURA,
  exportarTodoElStorage,
  hayDatosLocales,
  importarTodoElStorage,
  vaciarStorage,
} from "./storage";
export { procesarDebitosPendientes } from "./debitos";
export type { ResultadoDebito } from "./debitos";

export {
  inicializarDatosBase,
  NOMBRE_CATEGORIA_TRANSFERENCIA,
  NOMBRE_CATEGORIA_PRESTAMO,
  NOMBRE_CATEGORIA_GANANCIA_PRESTAMO,
  NOMBRE_CATEGORIA_PERDIDA_PRESTAMO,
} from "./seed";
export { useCollection } from "./useCollection";
export { useMoneda } from "./usePreferencias";
export { actualizarMoneda } from "./preferencias";
