import type { Categoria } from "@/lib/db";
import { obtenerColorCategoria } from "@/lib/categoria-filtros";
import { obtenerIconoCategoria } from "@/lib/icons";

/** Una categoría para elegir, teñida con su color. */
export default function BotonCategoria({
  categoria,
  todas,
  activa,
  onElegir,
}: {
  categoria: Categoria;
  /** Todas las categorías, en orden: de ahí sale el color de las que no tienen uno propio. */
  todas: Categoria[];
  activa: boolean;
  onElegir: () => void;
}) {
  const Icono = obtenerIconoCategoria(categoria.icono);
  const color = obtenerColorCategoria(categoria, todas);

  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onElegir}
      className={`ios-press flex h-[62px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[18px] px-0.5 ${
        activa ? "bg-accent text-white" : "text-ink"
      }`}
      style={activa ? undefined : { backgroundColor: `${color}2B` }}
    >
      <Icono size={21} />
      <span className="w-full truncate text-center text-[10.5px] font-medium leading-tight tracking-tight">
        {categoria.nombre}
      </span>
    </button>
  );
}
