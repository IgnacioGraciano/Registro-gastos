export type Moneda = "ARS" | "USD" | "EUR";

export const MONEDAS_DISPONIBLES: { codigo: Moneda; nombre: string; simbolo: string }[] = [
  { codigo: "ARS", nombre: "Peso argentino", simbolo: "$" },
  { codigo: "USD", nombre: "Dólar estadounidense", simbolo: "US$" },
  { codigo: "EUR", nombre: "Euro", simbolo: "€" },
];

/**
 * Formatea un monto según la moneda elegida en Configuración. Se mantiene
 * siempre el formato numérico "es-AR" (separador de miles con punto) para
 * que la app se vea consistente sin importar la moneda activa; lo único
 * que cambia es el código/símbolo de moneda.
 */
export function formatMonto(amount: number, moneda: Moneda = "ARS"): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: moneda,
    maximumFractionDigits: 0,
  }).format(amount);
}

export const MAX_DIGITOS_ENTEROS = 9;
export const MAX_DECIMALES = 2;

/** Formatea el string crudo que va tecleando el usuario con separador de miles, sin tocar la parte decimal mientras se escribe. */
export function formatearMontoEnVivo(raw: string): string {
  const [entero, decimal] = raw.split(",");
  const enteroFormateado = new Intl.NumberFormat("es-AR").format(Number(entero || "0"));
  return decimal !== undefined ? `${enteroFormateado},${decimal}` : enteroFormateado;
}

export function rawANumero(raw: string): number {
  const numero = parseFloat(raw.replace(",", "."));
  return Number.isFinite(numero) ? numero : 0;
}

/**
 * Convierte lo escrito en un input de monto ("50.000,5") al string crudo que
 * esperan `formatearMontoEnVivo` y `rawANumero` ("50000,5"). El punto siempre
 * es separador de miles, nunca decimal.
 */
export function limpiarMontoEscrito(texto: string): string {
  const [entero, ...resto] = texto.replace(/[^\d,]/g, "").split(",");
  const enteroLimpio = entero.replace(/^0+(?=\d)/, "").slice(0, MAX_DIGITOS_ENTEROS);
  if (resto.length === 0) return enteroLimpio;
  return `${enteroLimpio || "0"},${resto.join("").slice(0, MAX_DECIMALES)}`;
}

/** Un monto guardado (1500.5) como string crudo editable ("1500,5"). */
export function numeroARaw(monto: number): string {
  return String(monto).replace(".", ",");
}

export function formatDateShort(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

/** Convierte una fecha "YYYY-MM-DD" a "Hoy", "Ayer", o "dd mmm" según corresponda. */
export function formatFechaRelativa(fechaISO: string): string {
  const hoy = hoyISO();
  if (fechaISO === hoy) return "Hoy";
  if (fechaISO === ayerISO()) return "Ayer";

  const [anio, mes, dia] = fechaISO.split("-").map(Number);
  return formatDateShort(new Date(anio, mes - 1, dia));
}

/** "2027-02" + 31 → "2027-02-28": si el mes no tiene ese día, usa el último. */
export function fechaEnMes(mes: string, dia: number): string {
  const [anio, m] = mes.split("-").map(Number);
  const ultimo = new Date(anio, m, 0).getDate(); // día 0 del mes siguiente
  const valido = Math.min(Math.max(1, Math.trunc(dia)), ultimo);
  return `${mes}-${String(valido).padStart(2, "0")}`;
}

/** Suma (o resta) meses a un mes "YYYY-MM". */
export function sumarMeses(mes: string, cantidad: number): string {
  const [anio, m] = mes.split("-").map(Number);
  const total = anio * 12 + (m - 1) + cantidad;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export function mesActual(): string {
  return hoyISO().slice(0, 7);
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** "2027-02" → "febrero", o "febrero de 2026" si no es de este año. */
export function nombreMes(mes: string): string {
  const [anio, m] = mes.split("-").map(Number);
  const nombre = MESES[m - 1];
  return anio === new Date().getFullYear() ? nombre : `${nombre} de ${anio}`;
}

/** "2027-02-10" → "10 de febrero" (con el año si no es el actual). */
export function formatDia(fechaISO: string): string {
  return `${Number(fechaISO.slice(8))} de ${nombreMes(fechaISO.slice(0, 7))}`;
}

/** Título de un día en la lista de movimientos: "Hoy", "Ayer" o "Lunes 18 de enero". */
export function formatTituloDia(fechaISO: string): string {
  if (fechaISO === hoyISO()) return "Hoy";
  if (fechaISO === ayerISO()) return "Ayer";
  const [anio, m, dia] = fechaISO.split("-").map(Number);
  return `${DIAS[new Date(anio, m - 1, dia).getDay()]} ${formatDia(fechaISO)}`;
}

/** Fecha de hoy en formato "YYYY-MM-DD", en huso horario LOCAL (no UTC). */
export function hoyISO(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

/** Fecha de ayer en formato "YYYY-MM-DD", en huso horario LOCAL. */
export function ayerISO(): string {
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  const anio = ayer.getFullYear();
  const mes = String(ayer.getMonth() + 1).padStart(2, "0");
  const dia = String(ayer.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}
