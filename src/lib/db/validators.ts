import type { Billetera, Categoria, Presupuesto, Prestamo, Suscripcion, Transaccion } from "./types";

/**
 * Type guards usados al LEER de localStorage. Si el dato fue editado a mano,
 * corrompido, o quedó de una versión vieja del esquema, estas funciones lo
 * filtran en vez de dejar que rompa la app.
 */

function esString(v: unknown): v is string {
  return typeof v === "string";
}

function esNumeroFinito(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function esBooleano(v: unknown): v is boolean {
  return typeof v === "boolean";
}

/** Valida formato estricto "YYYY-MM-DD" (sin validar calendario, eso lo hace Date). */
function esFechaISO(v: unknown): v is string {
  return esString(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function esCompra(v: unknown): boolean {
  return (
    esObjeto(v) &&
    esString(v.id) &&
    esNumeroFinito(v.cuota) &&
    esNumeroFinito(v.cuotas) &&
    esFechaISO(v.fecha)
  );
}

export function esTransaccion(v: unknown): v is Transaccion {
  if (!esObjeto(v)) return false;
  return (
    esString(v.id) &&
    esNumeroFinito(v.monto) &&
    (v.tipo === "ingreso" || v.tipo === "gasto") &&
    esString(v.billeteraId) &&
    esString(v.categoriaId) &&
    esString(v.descripcion) &&
    esFechaISO(v.fecha) &&
    (v.transferenciaId === undefined || esString(v.transferenciaId)) &&
    (v.persona === undefined || esString(v.persona)) &&
    (v.perdidaId === undefined || esString(v.perdidaId)) &&
    (v.yaPagada === undefined || esBooleano(v.yaPagada)) &&
    (v.compra === undefined || esCompra(v.compra)) &&
    (v.resumen === undefined ||
      (esObjeto(v.resumen) && esString(v.resumen.tarjetaId) && esString(v.resumen.mes)))
  );
}

export function esBilletera(v: unknown): v is Billetera {
  if (!esObjeto(v)) return false;
  const tarjetaValida =
    v.tarjeta === undefined ||
    (esObjeto(v.tarjeta) && esNumeroFinito(v.tarjeta.cierre) && esNumeroFinito(v.tarjeta.vencimiento));
  return esString(v.id) && esString(v.nombre) && esNumeroFinito(v.saldo) && tarjetaValida;
}

/** Valida que sea un string con forma de color hex, ej "#1FBE82". */
function esColorHex(v: unknown): v is string {
  return esString(v) && /^#[0-9a-fA-F]{6}$/.test(v);
}

export function esCategoria(v: unknown): v is Categoria {
  if (!esObjeto(v)) return false;
  const tieneTipoValido =
    v.tipo === undefined || v.tipo === "gasto" || v.tipo === "ingreso" || v.tipo === "ambos";
  const tieneColorValido = v.color === undefined || esColorHex(v.color);
  const tieneOrdenValido = v.orden === undefined || esNumeroFinito(v.orden);
  return (
    esString(v.id) &&
    esString(v.nombre) &&
    esString(v.icono) &&
    esBooleano(v.esEditable) &&
    tieneTipoValido &&
    tieneColorValido &&
    tieneOrdenValido
  );
}

export function esSuscripcion(v: unknown): v is Suscripcion {
  if (!esObjeto(v)) return false;
  return (
    esString(v.id) &&
    esNumeroFinito(v.monto) &&
    esString(v.billeteraId) &&
    esString(v.categoriaId) &&
    (v.frecuencia === "mensual" || v.frecuencia === "anual") &&
    esFechaISO(v.proximoPago) &&
    (v.diaDeCobro === undefined || esNumeroFinito(v.diaDeCobro))
  );
}

export function esPresupuesto(v: unknown): v is Presupuesto {
  if (!esObjeto(v)) return false;
  return esString(v.id) && esString(v.categoriaId) && esNumeroFinito(v.montoMensual);
}

export function esPrestamo(v: unknown): v is Prestamo {
  if (!esObjeto(v)) return false;
  return (
    esString(v.id) &&
    esString(v.persona) &&
    esNumeroFinito(v.monto) &&
    esNumeroFinito(v.montoPagado) &&
    esString(v.billeteraId) &&
    esString(v.transaccionId) &&
    esString(v.descripcion) &&
    esFechaISO(v.fecha)
  );
}
