import { useSyncExternalStore } from "react";
import {
  EVENTO_CAMBIO,
  exportarTodoElStorage,
  hayDatosLocales,
  importarTodoElStorage,
  vaciarStorage,
} from "@/lib/db/storage";
import { NUBE_DISPONIBLE } from "./config";
import {
  bajarCopia,
  leerCabecera,
  listarCopias,
  OtroDispositivoError,
  reclamarPrincipal,
  subirCopia,
  type CopiaGuardada,
} from "./copias";
import type { User } from "firebase/auth";
import { obtenerFirebase, type Firebase } from "./firebase";
import { guardar, hayCambiosSinSubir, leer, marcarCambio, nuevoId, rolActual, type Rol } from "./local";

/**
 * Copia automática en la nube.
 *
 * Los datos de verdad siguen estando en el dispositivo (lib/db): acá sólo se
 * copian. Hay UN dispositivo que carga ("principal"); los demás sólo miran.
 * Así nunca hay dos versiones para mezclar. Un dispositivo recién conectado
 * no sube nada hasta que se elige qué hacer, para no pisar la copia buena.
 */
export type EstadoNube =
  | "desconectado"
  | "conectando"
  | "elegir" // hay una copia hecha desde otro dispositivo: falta decidir qué hacer en este
  | "al-dia"
  | "subiendo"
  | "sin-conexion"
  | "reingresar" // estaba activada pero se perdió la sesión
  | "error";

export interface Nube {
  estado: EstadoNube;
  rol: Rol;
  email: string | null;
  ultimaCopia: number | null;
  error: string | null;
  bienvenida: boolean;
}

const INICIAL: Nube = {
  estado: "desconectado",
  rol: null,
  email: null,
  ultimaCopia: null,
  error: null,
  bienvenida: false,
};
let nube: Nube = INICIAL;
const oyentes = new Set<() => void>();

function cambiar(parche: Partial<Nube>): void {
  nube = { ...nube, ...parche, rol: rolActual(), bienvenida: leer("bienvenida") === "pendiente" };
  oyentes.forEach((f) => f());
}

export function useNube(): Nube {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    () => nube,
    () => INICIAL
  );
}

function fechaUltima(): number | null {
  return Number(leer("ultimaCopia")) || null;
}

function mostrarError(error: unknown): void {
  const codigo = (error as { code?: string })?.code ?? "";
  if (!navigator.onLine || /unavailable|network-request-failed|deadline/.test(codigo)) {
    cambiar({ estado: "sin-conexion", error: null });
    return;
  }
  console.error("[nube]", error);
  const texto = /permission-denied/.test(codigo)
    ? "Esta cuenta de Google no tiene permiso para guardar datos acá."
    : /unauthorized-domain/.test(codigo)
      ? "Falta autorizar esta dirección en Firebase."
      : error instanceof Error && !codigo
        ? error.message
        : `Algo falló (${codigo || "sin detalle"}). Probá de nuevo.`;
  cambiar({ estado: "error", error: texto });
}

async function sesion() {
  const fb = await obtenerFirebase();
  await fb.auth.authStateReady();
  const usuario = fb.auth.currentUser;
  return usuario ? { fb, uid: usuario.uid, email: usuario.email } : null;
}

// Las operaciones van de a una, en orden: nunca una subida en medio de una restauración.
let cola: Promise<unknown> = Promise.resolve();
function enOrden<T>(tarea: () => Promise<T>): Promise<T> {
  const resultado = cola.then(tarea);
  cola = resultado.catch(() => undefined);
  return resultado;
}

/** Compara este dispositivo con la nube y sube o baja lo que haga falta. */
async function sincronizarAhora(): Promise<void> {
  if (!leer("uid")) return;
  try {
    const s = await sesion();
    if (!s) {
      cambiar({ estado: "reingresar", error: null });
      return;
    }
    const cabecera = await leerCabecera(s.fb, s.uid);
    const rol = rolActual();

    if (rol === "lector" && cabecera?.ultima) {
      const version = `${cabecera.ultima}/${cabecera.marca}`;
      if (version !== leer("bajada")) {
        importarTodoElStorage(await bajarCopia(s.fb, s.uid, cabecera.ultima));
        guardar("bajada", version);
      }
      cambiar({ estado: "al-dia", email: s.email, ultimaCopia: cabecera.actualizada, error: null });
      return;
    }
    if (rol !== "principal" || (cabecera && cabecera.principal !== leer("dispositivo"))) {
      guardar("rol", null);
      cambiar({
        estado: "elegir",
        email: s.email,
        ultimaCopia: cabecera?.actualizada ?? null,
        error: null,
      });
      return;
    }
    // Se repite por si se cargó algo mientras subía.
    while ((hayCambiosSinSubir() || !cabecera?.ultima) && hayDatosLocales()) {
      cambiar({ estado: "subiendo", email: s.email, error: null });
      await subirCopia(s.fb, s.uid, exportarTodoElStorage());
      if (!hayCambiosSinSubir()) break;
    }
    cambiar({ estado: "al-dia", email: s.email, ultimaCopia: fechaUltima(), error: null });
  } catch (error) {
    if (error instanceof OtroDispositivoError) {
      guardar("rol", null);
      cambiar({ estado: "elegir", error: null });
    } else {
      mostrarError(error);
    }
  }
}

function sincronizar(): Promise<void> {
  return enOrden(sincronizarAhora);
}

/** Se llama al abrir la app ANTES de crear los datos base. */
export function prepararBienvenida(): void {
  if (!NUBE_DISPONIBLE || leer("bienvenida") || leer("uid")) return;
  const enUso = hayDatosLocales() || window.localStorage.getItem("prestamos-store") !== null;
  guardar("bienvenida", enUso ? "vista" : "pendiente");
}

export function empezarDeCero(): void {
  guardar("bienvenida", "vista");
  cambiar({});
}

/** Arranca la copia automática. Devuelve la función para detenerla. */
export function iniciarNube(): () => void {
  if (!NUBE_DISPONIBLE) return () => {};
  cambiar({ ultimaCopia: fechaUltima(), estado: leer("uid") ? "conectando" : "desconectado" });
  if (leer("entrando")) void completarEntrada();
  else void sincronizar();

  let espera: ReturnType<typeof setTimeout> | undefined;
  const alCambiar = () => {
    if (rolActual() !== "principal") return;
    clearTimeout(espera);
    espera = setTimeout(sincronizar, 2000); // junta varios cambios seguidos en una sola subida
  };
  const alVerse = () => {
    clearTimeout(espera);
    // Al salir de la app se sube enseguida lo que falte; al volver se controla todo.
    if (document.visibilityState === "visible" || hayCambiosSinSubir()) void sincronizar();
  };
  const cadaMinuto = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (rolActual() === "lector" || hayCambiosSinSubir()) void sincronizar();
  }, 60_000);

  window.addEventListener(EVENTO_CAMBIO, alCambiar);
  window.addEventListener("online", sincronizar);
  document.addEventListener("visibilitychange", alVerse);
  return () => {
    clearTimeout(espera);
    clearInterval(cadaMinuto);
    window.removeEventListener(EVENTO_CAMBIO, alCambiar);
    window.removeEventListener("online", sincronizar);
    document.removeEventListener("visibilitychange", alVerse);
  };
}

/** Va cargando Firebase para que el botón responda enseguida. */
export async function prepararEntrada(): Promise<void> {
  await obtenerFirebase();
}

/** Va a la página de Google en esta misma pantalla. Al volver, sigue en `completarEntrada`. */
export async function entrar(): Promise<void> {
  try {
    const fb = await obtenerFirebase();
    const proveedor = new fb.authMod.GoogleAuthProvider();
    proveedor.setCustomParameters({ prompt: "select_account" });
    guardar("entrando", "1");
    await fb.authMod.signInWithRedirect(fb.auth, proveedor);
  } catch (error) {
    guardar("entrando", null);
    mostrarError(error);
  }
}

/** Se llama al abrir la app si se había ido a la página de Google. */
async function completarEntrada(): Promise<void> {
  guardar("entrando", null);
  let fb: Firebase;
  let usuario: User;
  try {
    cambiar({ estado: "conectando", error: null });
    fb = await obtenerFirebase();
    const resultado = await fb.authMod.getRedirectResult(fb.auth);
    const quien = resultado?.user ?? fb.auth.currentUser;
    if (!quien) {
      // Volvió sin elegir ninguna cuenta.
      cambiar({ estado: leer("uid") ? "reingresar" : "desconectado" });
      return;
    }
    usuario = quien;
  } catch (error) {
    mostrarError(error);
    return;
  }

  await enOrden(async () => {
    try {
      cambiar({ estado: "conectando", email: usuario.email, error: null });
      const cabecera = await leerCabecera(fb, usuario.uid);
      if (!cabecera?.ultima && leer("bienvenida") === "pendiente") {
        // Venía a recuperar sus datos: mejor avisar que dejarlo en una app vacía.
        throw new Error("En esa cuenta no hay ninguna copia. Probá con otra o empezá de cero.");
      }
      const mismaCuenta = leer("uid") === usuario.uid;
      if (!mismaCuenta) guardar("rol", null);
      guardar("uid", usuario.uid);
      // Cuenta sin copias, o este mismo dispositivo que vuelve a entrar: sigue siendo el que carga.
      const esElPrincipal = cabecera !== null && cabecera.principal === leer("dispositivo");
      if (!cabecera?.ultima || esElPrincipal) {
        guardar("rol", "principal");
        guardar("bienvenida", "vista");
        marcarCambio();
      }
      await sincronizarAhora();
    } catch (error) {
      await fb.authMod.signOut(fb.auth).catch(() => undefined);
      mostrarError(error);
    }
  });
}

async function traerUltima(rol: "principal" | "lector"): Promise<void> {
  const s = await sesion();
  if (!s) throw new Error("Tenés que entrar de nuevo con tu cuenta.");
  const cabecera = await leerCabecera(s.fb, s.uid);
  if (!cabecera?.ultima) throw new Error("Todavía no hay ninguna copia guardada.");
  const datos = await bajarCopia(s.fb, s.uid, cabecera.ultima);
  importarTodoElStorage(datos);
  if (rol === "principal") {
    guardar("rol", null); // hasta confirmarlo en la nube, no sube nada
    await reclamarPrincipal(s.fb, s.uid);
  } else {
    guardar("bajada", `${cabecera.ultima}/${cabecera.marca}`);
  }
  guardar("rol", rol);
  guardar("bienvenida", "vista");
  window.location.reload();
}

function accion(tarea: () => Promise<void>): Promise<void> {
  return enOrden(async () => {
    try {
      await tarea();
    } catch (error) {
      mostrarError(error);
      throw error;
    }
  });
}

/** Trae la última copia y sigue cargando desde acá (celu nuevo). */
export const usarEsteDispositivo = () => accion(() => traerUltima("principal"));

/** Trae la última copia y deja este dispositivo sólo para mirar (la compu). */
export const soloMirar = () => accion(() => traerUltima("lector"));

/** Descarta lo de la nube como versión actual y sube lo de este dispositivo. Las copias anteriores quedan. */
export const subirLoDeAca = () =>
  accion(async () => {
    const s = await sesion();
    if (!s) throw new Error("Tenés que entrar de nuevo con tu cuenta.");
    await reclamarPrincipal(s.fb, s.uid);
    guardar("serie", nuevoId());
    guardar("rol", "principal");
    guardar("bienvenida", "vista");
    marcarCambio();
    await sincronizarAhora();
  });

export async function verCopias(): Promise<CopiaGuardada[]> {
  const s = await sesion();
  if (!s) throw new Error("Tenés que entrar de nuevo con tu cuenta.");
  return listarCopias(s.fb, s.uid);
}

/** Vuelve a una copia anterior. Antes sube lo actual, así también se puede deshacer. */
export const volverA = (id: string) =>
  accion(async () => {
    const s = await sesion();
    if (!s) throw new Error("Tenés que entrar de nuevo con tu cuenta.");
    if (hayCambiosSinSubir()) await subirCopia(s.fb, s.uid, exportarTodoElStorage());
    importarTodoElStorage(await bajarCopia(s.fb, s.uid, id));
    window.location.reload();
  });

export const salir = () =>
  accion(async () => {
    const eraLector = rolActual() === "lector";
    if (!eraLector) await sincronizarAhora(); // último intento de dejar todo guardado
    const fb = await obtenerFirebase();
    await fb.authMod.signOut(fb.auth);
    guardar("rol", null);
    guardar("uid", null);
    guardar("bajada", null);
    if (eraLector) {
      // Lo que había acá era sólo una copia para mirar: no queda nada en este dispositivo.
      vaciarStorage();
      guardar("bienvenida", null);
      window.location.reload();
      return;
    }
    cambiar({ estado: "desconectado", email: null, error: null });
  });
