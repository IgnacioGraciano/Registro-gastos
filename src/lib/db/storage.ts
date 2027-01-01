/**
 * Capa más baja del motor de persistencia: lectura/escritura segura sobre
 * localStorage + un sistema de notificaciones para que cualquier parte de
 * la UI pueda "suscribirse" a cambios de una key y re-renderizar sola.
 *
 * Por qué localStorage y no SQLite-wasm:
 * para una app 100% personal, de un solo usuario y sin servidor, un wrapper
 * reactivo sobre localStorage da la misma robustez práctica (CRUD seguro,
 * validado y reactivo) sin sumar ~1MB de WebAssembly ni complejidad de
 * inicialización async. Todo el acceso pasa SIEMPRE por este archivo, así
 * que si en el futuro se quiere migrar a IndexedDB o sql.js, sólo hay que
 * reimplementar estas 4 funciones.
 */

import { esLector, guardar, marcarCambio, nuevoId } from "@/lib/nube/local";

type Listener = () => void;

/** Se dispara en `window` cuando cambian los datos locales (lo escucha la copia en la nube). */
export const EVENTO_CAMBIO = "gg-cambio";
/** Se dispara en `window` cuando se quiso modificar algo en un dispositivo que sólo mira. */
export const EVENTO_SOLO_LECTURA = "gg-solo-lectura";

const PREFIJO = "gg:"; // namespace para no colisionar con otras apps en el mismo dominio
const listenersPorKey = new Map<string, Set<Listener>>();

function esNavegador(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function clave(key: string): string {
  return key.startsWith(PREFIJO) ? key : `${PREFIJO}${key}`;
}

function notificar(key: string): void {
  listenersPorKey.get(key)?.forEach((listener) => listener());
}

/** Sincronización entre pestañas/ventanas: el evento "storage" sólo dispara en pestañas que NO hicieron el cambio. */
if (esNavegador()) {
  window.addEventListener("storage", (evento) => {
    if (evento.key) notificar(evento.key);
  });
}

/** Permite a cualquier consumidor (ej. un hook de React) reaccionar a cambios de una key. */
export function suscribirseAKey(key: string, listener: Listener): () => void {
  const k = clave(key);
  if (!listenersPorKey.has(k)) listenersPorKey.set(k, new Set());
  listenersPorKey.get(k)!.add(listener);
  return () => listenersPorKey.get(k)?.delete(listener);
}

/** true si este dispositivo no puede modificar datos (y avisa a la UI). */
export function bloqueadoPorSoloLectura(): boolean {
  if (!esNavegador() || !esLector()) return false;
  window.dispatchEvent(new Event(EVENTO_SOLO_LECTURA));
  return true;
}

function avisarCambio(): void {
  marcarCambio();
  window.dispatchEvent(new Event(EVENTO_CAMBIO));
}

/** true si la app ya guardó algo alguna vez en este dispositivo. */
export function hayDatosLocales(): boolean {
  return Object.keys(exportarTodoElStorage()).length > 0;
}

export function leerRaw(key: string): string | null {
  if (!esNavegador()) return null;
  try {
    return window.localStorage.getItem(clave(key));
  } catch (error) {
    // Puede fallar en modo incógnito estricto, con storage lleno, o con
    // localStorage deshabilitado por política del navegador.
    console.error(`[storage] No se pudo leer "${key}":`, error);
    return null;
  }
}

/** El dispositivo no dejó guardar: no hay espacio o el almacenamiento está deshabilitado. */
export class SinEspacioError extends Error {
  constructor() {
    super("No se guardó: este dispositivo no tiene más espacio. Liberá un poco y probá de nuevo.");
    this.name = "SinEspacioError";
  }
}

/** Lo que había en cada clave antes de la operación en curso; null = no hay ninguna en curso. */
let previosDeOperacion: Map<string, string | null> | null = null;

/** Se llama DESPUÉS de cambiar la clave: si el cambio falló, no hay nada que reponer. */
function recordarPrevio(k: string, previo: string | null): void {
  if (previosDeOperacion && !previosDeOperacion.has(k)) previosDeOperacion.set(k, previo);
}

/**
 * Ejecuta varias escrituras como una sola: si alguna falla, vuelve todo a como
 * estaba. Sin esto podía quedar el movimiento guardado y el saldo sin actualizar.
 */
export function todoONada<T>(operacion: () => T): T {
  if (previosDeOperacion) return operacion(); // ya está dentro de otra
  const previos = new Map<string, string | null>();
  previosDeOperacion = previos;
  try {
    return operacion();
  } catch (error) {
    // Primero se libera lugar y después se repone: lo de antes siempre entraba.
    previos.forEach((_, k) => window.localStorage.removeItem(k));
    previos.forEach((valor, k) => {
      if (valor !== null) window.localStorage.setItem(k, valor);
    });
    previos.forEach((_, k) => notificar(k));
    throw error;
  } finally {
    previosDeOperacion = null;
  }
}

export function escribirRaw(key: string, valor: string): boolean {
  if (!esNavegador() || bloqueadoPorSoloLectura()) return false;
  try {
    const previo = window.localStorage.getItem(clave(key));
    window.localStorage.setItem(clave(key), valor);
    recordarPrevio(clave(key), previo);
    notificar(clave(key));
    avisarCambio();
    return true;
  } catch (error) {
    console.error(`[storage] No se pudo escribir "${key}" (¿quota llena?):`, error);
    return false;
  }
}

export function eliminarRaw(key: string): void {
  if (!esNavegador() || bloqueadoPorSoloLectura()) return;
  try {
    const previo = window.localStorage.getItem(clave(key));
    window.localStorage.removeItem(clave(key));
    recordarPrevio(clave(key), previo);
    notificar(clave(key));
    avisarCambio();
  } catch (error) {
    console.error(`[storage] No se pudo eliminar "${key}":`, error);
  }
}

/**
 * Vuelca TODO lo que la app guardó en localStorage (todas las claves con el
 * prefijo `gg:`) a un objeto plano. Es la base del backup exportable y
 * también de la copia en la nube (ver lib/nube).
 */
export function exportarTodoElStorage(): Record<string, string> {
  if (!esNavegador()) return {};
  const resultado: Record<string, string> = {};
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith(PREFIJO)) {
      const valor = window.localStorage.getItem(key);
      if (valor !== null) resultado[key] = valor;
    }
  }
  return resultado;
}

/**
 * Restaura un backup generado por `exportarTodoElStorage`. REEMPLAZA todos
 * los datos actuales de la app por los del backup. Sólo toca claves con
 * el prefijo `gg:` (nunca toca otra cosa que hubiera en el localStorage del
 * dominio, por si en algún momento conviviera con otra app).
 */
export function importarTodoElStorage(datos: Record<string, string>): void {
  if (!esNavegador()) return;

  const entradas = Object.entries(datos).filter(
    ([key, valor]) => key.startsWith(PREFIJO) && typeof valor === "string"
  );
  // Si el archivo no trae nada de esta app, no se toca nada (evita vaciar la app por error).
  if (entradas.length === 0) {
    throw new Error("El backup no contiene datos de esta app.");
  }

  // Reemplazo real: primero se borran TODAS las claves propias actuales. Una
  // colección vacía no se exporta (su clave no existe), así que sin este paso
  // lo que hubiera hoy en esa colección sobreviviría mezclado con el backup.
  const previos = exportarTodoElStorage();
  const borrarPropios = () =>
    Object.keys(exportarTodoElStorage()).forEach((key) => window.localStorage.removeItem(key));
  borrarPropios();

  try {
    for (const [key, valor] of entradas) window.localStorage.setItem(key, valor);
  } catch (error) {
    // No entró todo (storage lleno): se vuelve a lo que había, para no quedar a medias.
    console.error("[storage] No se pudieron restaurar los datos:", error);
    borrarPropios();
    for (const [key, valor] of Object.entries(previos)) window.localStorage.setItem(key, valor);
    throw new Error("No hay espacio en este dispositivo para guardar esos datos.");
  }

  // Son otros datos: la próxima copia en la nube va aparte, sin pisar la de hoy.
  guardar("serie", nuevoId());
  marcarCambio();
  listenersPorKey.forEach((_, key) => notificar(key));
}

/** Borra todos los datos de la app de este dispositivo (al cerrar sesión donde sólo se miraba). */
export function vaciarStorage(): void {
  if (!esNavegador()) return;
  Object.keys(exportarTodoElStorage()).forEach((key) => window.localStorage.removeItem(key));
}
