/**
 * Estado de la copia en la nube propio de ESTE dispositivo. Usa el prefijo
 * `nube:` (y no `gg:`) a propósito: no tiene que viajar en los backups ni
 * borrarse al restaurar una copia.
 */
const PREFIJO = "nube:";

/** principal: carga y sube. lector: sólo mira. null: todavía no se eligió. */
export type Rol = "principal" | "lector" | null;

type ClaveLocal =
  | "rol"
  | "uid" // cuenta para la que se eligió el rol
  | "dispositivo"
  | "serie" // identifica una "línea" de datos: cambia al restaurar, para no pisar copias anteriores
  | "cambio" // marca del último cambio local
  | "subido" // marca del último cambio que ya está en la nube
  | "ultimaCopia" // ms
  | "bajada" // (lector) id y fecha de la copia que se está mostrando
  | "entrando" // se fue a la página de Google y todavía no volvió
  | "bienvenida";

export function leer(clave: ClaveLocal): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PREFIJO + clave);
  } catch {
    return null;
  }
}

export function guardar(clave: ClaveLocal, valor: string | null): void {
  try {
    if (valor === null) window.localStorage.removeItem(PREFIJO + clave);
    else window.localStorage.setItem(PREFIJO + clave, valor);
  } catch (error) {
    console.error(`[nube] No se pudo guardar "${clave}":`, error);
  }
}

export function rolActual(): Rol {
  const rol = leer("rol");
  return rol === "principal" || rol === "lector" ? rol : null;
}

export function esLector(): boolean {
  return rolActual() === "lector";
}

export function nuevoId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function idDispositivo(): string {
  const actual = leer("dispositivo");
  if (actual) return actual;
  const nuevo = nuevoId();
  guardar("dispositivo", nuevo);
  return nuevo;
}

export function serieActual(): string {
  const actual = leer("serie");
  if (actual) return actual;
  const nueva = nuevoId();
  guardar("serie", nueva);
  return nueva;
}

export function marcarCambio(): void {
  guardar("cambio", nuevoId());
}

export function hayCambiosSinSubir(): boolean {
  return leer("cambio") !== leer("subido");
}
