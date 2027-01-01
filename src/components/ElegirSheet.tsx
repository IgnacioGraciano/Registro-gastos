"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import BottomSheet from "./BottomSheet";

export interface Opcion {
  id: string;
  titulo: string;
  detalle?: string;
  icono?: ReactNode;
}

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  opciones: Opcion[];
  elegida: string | null;
  onElegir: (id: string) => void;
  children?: ReactNode;
}

/** Hoja con una lista para elegir una sola opción: al tocarla, se cierra. */
export default function ElegirSheet({
  abierto,
  onCerrar,
  titulo,
  opciones,
  elegida,
  onElegir,
  children,
}: Props) {
  return (
    <BottomSheet abierto={abierto} onCerrar={onCerrar} titulo={titulo}>
      <div className="overflow-hidden rounded-ios bg-surface shadow-card">
        {opciones.map((o, i) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={elegida === o.id}
            onClick={() => {
              onElegir(o.id);
              onCerrar();
            }}
            className={`ios-press flex w-full items-center gap-3 px-4 py-3 text-left ${
              i > 0 ? "border-t border-surface-line" : ""
            }`}
          >
            {o.icono}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium text-ink">{o.titulo}</span>
              {o.detalle && <span className="block text-[12px] text-ink-soft">{o.detalle}</span>}
            </span>
            {elegida === o.id && <Check size={17} className="shrink-0 text-accent" />}
          </button>
        ))}
      </div>
      {children}
    </BottomSheet>
  );
}
