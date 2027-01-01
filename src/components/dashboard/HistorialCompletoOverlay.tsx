"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft } from "lucide-react";
import {
  categoriasRepo,
  transaccionesRepo,
  useCollection,
  NOMBRE_CATEGORIA_PRESTAMO,
} from "@/lib/db";
import { compararRecientePrimero } from "@/lib/db/orden";
import { ID_SIN_CATEGORIA, finDeMes, inicioDeMes } from "@/lib/dashboard";
import ListaMovimientos from "@/components/movimientos/ListaMovimientos";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  categoriaId?: string;
  tituloFiltro?: string;
  /** Si true, filtra sólo los movimientos del mes actual. */
  soloMesActual?: boolean;
  /** Rango explícito de fechas (para Estadísticas: filtra el período seleccionado). */
  desdeHasta?: { desde: string; hasta: string };
}

export default function HistorialCompletoOverlay({
  abierto,
  onCerrar,
  categoriaId,
  tituloFiltro,
  soloMesActual,
  desdeHasta,
}: Props) {
  const transacciones = useCollection(transaccionesRepo);
  const categorias = useCollection(categoriasRepo);

  // Se renderiza en `#app-overlays` (igual que BottomSheet) y no en el lugar
  // donde se lo invoca: ahí adentro quedaba posicionado contra el contenido
  // scrolleable, y si la página estaba scrolleada se abría fuera de pantalla.
  const [portalRoot, setPortalRoot] = useState<Element | null>(null);
  useEffect(() => {
    setPortalRoot(document.getElementById("app-overlays"));
  }, []);

  if (!abierto || !portalRoot) return null;

  const desde = desdeHasta?.desde ?? (soloMesActual ? inicioDeMes() : null);
  const hasta = desdeHasta?.hasta ?? (soloMesActual ? finDeMes() : null);

  // La plata que le das a alguien y te devuelve es un movimiento propio, no un
  // ingreso/gasto real: se ve en "Me deben", no acá. Sólo dejan rastro lo que
  // te devolvieron de más y lo que pasaste a gasto (categorías separadas).
  const idCategoriaPrestamo = categoriasRepo
    .getAll()
    .find((c) => c.nombre === NOMBRE_CATEGORIA_PRESTAMO)?.id;

  const items = transacciones
    .filter((t) => {
      if (idCategoriaPrestamo && t.categoriaId === idCategoriaPrestamo) return false;
      if (categoriaId === ID_SIN_CATEGORIA) {
        // "Sin categoría": movimientos cuya categoría fue eliminada.
        if (categorias.some((c) => c.id === t.categoriaId)) return false;
      } else if (categoriaId && t.categoriaId !== categoriaId) {
        return false;
      }
      if (desde && t.fecha < desde) return false;
      if (hasta && t.fecha > hasta) return false;
      return true;
    })
    .sort(compararRecientePrimero);

  return createPortal(
    <div className="pointer-events-auto absolute inset-0 z-[80] flex flex-col bg-surface-base">
      <header className="flex shrink-0 items-center gap-3 border-b border-surface-line bg-surface-base px-5 pb-3 pt-[calc(var(--safe-top)+14px)]">
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Volver"
          className="ios-press flex h-8 w-8 items-center justify-center rounded-full bg-surface shadow-card"
        >
          <ChevronLeft size={18} className="text-ink" />
        </button>
        <h1 className="text-[17px] font-bold text-ink">
          {tituloFiltro ?? "Movimientos"}
        </h1>
      </header>

      <div className="no-scrollbar scroll-contenido flex-1 overflow-y-auto px-5 pb-[calc(var(--safe-bottom)+24px)] pt-4">
        {items.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-ink-faint">
            {categoriaId ? "No hay movimientos en este período." : "Todavía no hay movimientos."}
          </p>
        ) : (
          <ListaMovimientos items={items} />
        )}
      </div>
    </div>,
    portalRoot
  );
}
