import type { Firebase } from "./firebase";
import { guardar, idDispositivo, leer, marcarCambio, nuevoId, serieActual } from "./local";

/**
 * Cómo se guarda en Firestore:
 *   users/{uid}                        → qué dispositivo carga y cuál es la última copia
 *   users/{uid}/copias/{fecha_serie}   → una copia completa por día
 *   users/{uid}/copias/{id}/partes/{n} → el contenido, en trozos (Firestore admite 1 MB por documento)
 */
const MAX_COPIAS = 30;
const LETRAS_POR_PARTE = 250_000; // como mucho ~750 KB por documento

export interface Cabecera {
  principal: string;
  ultima: string | null;
  marca: string | null;
  actualizada: number | null; // ms
}

export interface CopiaGuardada {
  id: string;
  creada: number; // ms
}

/** Otro dispositivo pasó a ser el que carga: este no tiene que subir nada más. */
export class OtroDispositivoError extends Error {}

function refUsuario({ fs, db }: Firebase, uid: string) {
  return fs.doc(db, "users", uid);
}
function refCopia({ fs, db }: Firebase, uid: string, id: string) {
  return fs.doc(db, "users", uid, "copias", id);
}
function refParte({ fs, db }: Firebase, uid: string, id: string, n: number) {
  return fs.doc(db, "users", uid, "copias", id, "partes", String(n));
}

function hoyLocal(): string {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export async function leerCabecera(fb: Firebase, uid: string): Promise<Cabecera | null> {
  const snap = await fb.fs.getDoc(refUsuario(fb, uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    principal: String(d.principal),
    ultima: d.ultima ?? null,
    marca: d.marca ?? null,
    actualizada: d.actualizada?.toMillis?.() ?? null,
  };
}

/** Deja a este dispositivo como el que carga. */
export async function reclamarPrincipal(fb: Firebase, uid: string): Promise<void> {
  await fb.fs.setDoc(refUsuario(fb, uid), { principal: idDispositivo() }, { merge: true });
}

export async function subirCopia(
  fb: Firebase,
  uid: string,
  datos: Record<string, string>
): Promise<void> {
  const { fs, db } = fb;
  if (!leer("cambio")) marcarCambio();
  const marca = leer("cambio") ?? nuevoId();
  const id = `${hoyLocal()}_${serieActual()}`;
  const texto = JSON.stringify(datos);
  const partes: string[] = [];
  for (let i = 0; i < texto.length; i += LETRAS_POR_PARTE) {
    partes.push(texto.slice(i, i + LETRAS_POR_PARTE));
  }

  const esCopiaNueva = await fs.runTransaction(db, async (tx) => {
    const usuario = await tx.get(refUsuario(fb, uid));
    if (usuario.exists() && usuario.data().principal !== idDispositivo()) {
      throw new OtroDispositivoError();
    }
    const anterior = await tx.get(refCopia(fb, uid, id));
    const partesAnteriores: number = anterior.exists() ? anterior.data().partes : 0;

    partes.forEach((t, n) => tx.set(refParte(fb, uid, id, n), { t, marca }));
    for (let n = partes.length; n < partesAnteriores; n++) tx.delete(refParte(fb, uid, id, n));
    tx.set(refCopia(fb, uid, id), {
      partes: partes.length,
      marca,
      creada: fs.serverTimestamp(),
    });
    tx.set(refUsuario(fb, uid), {
      principal: idDispositivo(),
      ultima: id,
      marca,
      actualizada: fs.serverTimestamp(),
    });
    return !anterior.exists();
  });

  guardar("subido", marca);
  guardar("ultimaCopia", String(Date.now()));

  if (esCopiaNueva) {
    // La copia ya está a salvo: si falla la limpieza, se reintenta con la del día siguiente.
    await borrarCopiasViejas(fb, uid).catch((e) => console.warn("[nube] limpieza:", e));
  }
}

async function borrarCopiasViejas(fb: Firebase, uid: string): Promise<void> {
  const { fs, db } = fb;
  const todas = await fs.getDocs(
    fs.query(fs.collection(db, "users", uid, "copias"), fs.orderBy("creada", "desc"))
  );
  for (const vieja of todas.docs.slice(MAX_COPIAS)) {
    const lote = fs.writeBatch(db);
    for (let n = 0; n < vieja.data().partes; n++) lote.delete(refParte(fb, uid, vieja.id, n));
    lote.delete(vieja.ref);
    await lote.commit();
  }
}

export async function listarCopias(fb: Firebase, uid: string): Promise<CopiaGuardada[]> {
  const { fs, db } = fb;
  const snap = await fs.getDocs(
    fs.query(
      fs.collection(db, "users", uid, "copias"),
      fs.orderBy("creada", "desc"),
      fs.limit(MAX_COPIAS)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, creada: d.data().creada.toMillis() }));
}

export async function bajarCopia(
  fb: Firebase,
  uid: string,
  id: string
): Promise<Record<string, string>> {
  // Si justo se está subiendo una versión nueva, las partes pueden no coincidir: se reintenta.
  for (let intento = 0; intento < 3; intento++) {
    const copia = await fb.fs.getDoc(refCopia(fb, uid, id));
    if (!copia.exists()) throw new Error("Esa copia ya no existe.");
    const { partes, marca } = copia.data();
    const trozos = await Promise.all(
      Array.from({ length: partes }, (_, n) => fb.fs.getDoc(refParte(fb, uid, id, n)))
    );
    if (trozos.every((t) => t.exists() && t.data().marca === marca)) {
      return JSON.parse(trozos.map((t) => t.data()!.t).join(""));
    }
  }
  throw new Error("La copia se está actualizando. Probá de nuevo en un momento.");
}
