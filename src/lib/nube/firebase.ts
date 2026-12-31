import { FIREBASE_CONFIG, USAR_EMULADOR } from "./config";

/**
 * Firebase se carga recién cuando hace falta (al entrar o si ya hay sesión),
 * así la app abre igual de rápido y sin internet para quien no use la nube.
 */
async function cargar() {
  if (!FIREBASE_CONFIG) throw new Error("Firebase no está configurado.");
  const [{ initializeApp, getApps }, authMod, fs] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore/lite"),
  ]);
  const yaExiste = getApps().length > 0;
  const app = yaExiste ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  const db = fs.getFirestore(app);
  if (USAR_EMULADOR && !yaExiste) {
    authMod.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    fs.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  auth.languageCode = "es";
  return { auth, db, authMod, fs };
}

export type Firebase = Awaited<ReturnType<typeof cargar>>;
let promesa: Promise<Firebase> | null = null;

export function obtenerFirebase(): Promise<Firebase> {
  promesa ??= cargar().catch((error) => {
    promesa = null; // ej. sin internet: que se pueda reintentar
    throw error;
  });
  return promesa;
}
