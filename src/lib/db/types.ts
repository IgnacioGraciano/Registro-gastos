/**
 * Tipos del dominio. Estas interfaces son la "fuente de verdad" de la forma
 * de los datos: tanto el motor de persistencia como la UI deben tipar todo
 * en base a esto.
 */

export type TipoTransaccion = "ingreso" | "gasto";
export type FrecuenciaSuscripcion = "mensual" | "anual";

export interface Transaccion {
  id: string; // UUID v4
  monto: number; // siempre positivo; el signo lo da `tipo`
  tipo: TipoTransaccion;
  billeteraId: string; // referencia a Billetera.id
  categoriaId: string; // referencia a Categoria.id
  descripcion: string;
  fecha: string; // formato "YYYY-MM-DD"
  /**
   * Timestamp de creación (ms desde epoch). OPCIONAL: sólo existe en
   * transacciones creadas después de agregar este campo; se usa para
   * desempatar el orden entre movimientos del mismo día (el más nuevo
   * primero). Datos viejos sin este campo siguen funcionando igual.
   */
  creadoEn?: number;
  /**
   * Sólo en las dos patas de una transferencia entre cuentas: ambas comparten
   * el mismo valor, para poder editarlas/borrarlas juntas. OPCIONAL: las
   * transferencias viejas no lo tienen (ver `buscarParTransferencia`).
   */
  transferenciaId?: string;
  /**
   * Nombre de la persona a la que le diste esta plata o que te la devolvió
   * (ver lib/db/meDeben.ts). OPCIONAL: sólo en movimientos de "Me deben".
   */
  persona?: string;
  /** Sólo en las dos patas de una deuda pasada a gasto: ambas comparten el mismo valor. */
  perdidaId?: string;
  /** Sólo en compras con tarjeta: cada cuota es una transacción con la fecha en que vence su resumen. */
  compra?: CompraTarjeta;
  /** Cuota de un resumen que ya estaba pago al cargarla: cuenta como gasto pero no como deuda. */
  yaPagada?: boolean;
  /** Sólo en las dos patas del pago de un resumen (además llevan `transferenciaId`). */
  resumen?: { tarjetaId: string; mes: string };
}

export interface CompraTarjeta {
  id: string; // compartido por todas las cuotas de la misma compra
  cuota: number; // 1..cuotas
  cuotas: number;
  fecha: string; // día de la compra, "YYYY-MM-DD"
}

/** Días del mes (1-31) en que cierra y vence el resumen. */
export interface DatosTarjeta {
  cierre: number;
  vencimiento: number;
}

export interface Billetera {
  id: string; // UUID v4
  nombre: string; // ej: "Mercado Pago", "Galicia", "Efectivo"
  saldo: number; // en una tarjeta es negativo: lo que falta pagar, cuotas futuras incluidas
  /** Sólo si es una tarjeta de crédito. */
  tarjeta?: DatosTarjeta;
}

export type TipoCategoria = "gasto" | "ingreso" | "ambos";

export interface Categoria {
  id: string; // UUID v4
  nombre: string; // ej: "Padel", "Super", "Comida"
  icono: string; // nombre de ícono de lucide-react, ej: "Utensils"
  esEditable: boolean; // si es false, no se puede renombrar ni eliminar
  /**
   * Para qué tipo de movimiento aplica esta categoría. Es OPCIONAL a propósito:
   * las categorías creadas antes de agregar este campo no lo tienen, y deben
   * seguir funcionando igual que siempre (se tratan como "ambos" en toda la
   * app — ver `categoriaAplicaA` en lib/categoria-filtros.ts).
   */
  tipo?: TipoCategoria;
  /**
   * Color personalizado (hex) para el ícono de la categoría. OPCIONAL: las
   * categorías sin color definido usan un color cíclico automático (ver
   * `obtenerColorCategoria` en lib/categoria-filtros.ts), así que datos viejos
   * siguen funcionando sin cambios.
   */
  color?: string;
  /** Posición en la lista. OPCIONAL: las categorías viejas sin este campo se ordenan al final. */
  orden?: number;
}

export interface Suscripcion {
  id: string; // UUID v4
  nombre: string;
  monto: number;
  billeteraId: string; // referencia a Billetera.id
  categoriaId: string; // referencia a Categoria.id
  frecuencia: FrecuenciaSuscripcion;
  proximoPago: string; // formato "YYYY-MM-DD"
  /**
   * Día del mes en que se cobra "de verdad" (1-31). OPCIONAL: las
   * suscripciones viejas no lo tienen y se usa el día de `proximoPago`.
   * Hace falta porque en meses cortos el cobro se adelanta al último día
   * (31 → 28 de febrero) y sin este dato el día quedaría corrido para siempre.
   */
  diaDeCobro?: number;
}

export interface Presupuesto {
  id: string; // UUID v4
  categoriaId: string; // referencia a Categoria.id (uno por categoría)
  montoMensual: number;
}

/** Préstamo en el formato VIEJO: sólo se usa para migrarlo a "Me deben" (ver migrarPrestamos.ts). */
export interface Prestamo {
  id: string; // UUID v4
  persona: string;
  monto: number; // monto original prestado
  montoPagado: number;
  billeteraId: string;
  /** Gasto vinculado que representa la salida de dinero al prestar. */
  transaccionId: string;
  descripcion: string;
  fecha: string; // formato "YYYY-MM-DD"
  /** Igual que en Transaccion: desempata el orden entre préstamos del mismo día. */
  creadoEn?: number;
}

/** Toda entidad persistida tiene, como mínimo, un id. */
export interface Identificable {
  id: string;
}
