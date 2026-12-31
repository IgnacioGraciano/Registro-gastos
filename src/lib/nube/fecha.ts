/** Ej: "hoy, 19:20" / "31/12, 19:20" / "31/12/2025, 19:20". */
export function formatearMomento(ms: number): string {
  const d = new Date(ms);
  const hoy = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  const hora = `${dos(d.getHours())}:${dos(d.getMinutes())}`;
  if (d.toDateString() === hoy.toDateString()) return `hoy, ${hora}`;
  const anio = d.getFullYear() === hoy.getFullYear() ? "" : `/${d.getFullYear()}`;
  return `${d.getDate()}/${d.getMonth() + 1}${anio}, ${hora}`;
}
