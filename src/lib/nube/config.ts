import type { FirebaseOptions } from "firebase/app";

/**
 * Datos de conexión del proyecto de Firebase. NO son secretos: sólo dicen a qué
 * proyecto conectarse. Lo que protege los datos son las reglas de Firestore
 * (ver firestore.rules). Mientras sea null, la copia en la nube no aparece.
 */
const CONFIG: FirebaseOptions | null = {
  apiKey: "AIzaSyAyZQ0UCu_YDFTgsnzcjH-9ywKCwBklyyU",
  authDomain: "registro-gastos-61294.firebaseapp.com",
  projectId: "registro-gastos-61294",
  appId: "1:532210429967:web:ec60cfbc11714d17a5b37a",
};

/** Sólo para pruebas: "1" usa el Firebase simulado (emulador) en vez del real. */
export const USAR_EMULADOR = process.env.NEXT_PUBLIC_FIREBASE_EMULADOR === "1";

export const FIREBASE_CONFIG: FirebaseOptions | null = USAR_EMULADOR
  ? { apiKey: "demo", projectId: "demo-gastos", authDomain: "127.0.0.1" }
  : CONFIG;

export const NUBE_DISPONIBLE = FIREBASE_CONFIG !== null;
