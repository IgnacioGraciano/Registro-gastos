"use client";

import { useState } from "react";
import { ChevronRight, Cloud } from "lucide-react";
import { NUBE_DISPONIBLE } from "@/lib/nube/config";
import { useNube, type EstadoNube } from "@/lib/nube/sync";
import NubeSheet from "./NubeSheet";

const RESUMEN: Record<EstadoNube, string> = {
  desconectado: "Sin activar",
  conectando: "Conectando…",
  elegir: "Falta elegir",
  "al-dia": "Al día",
  subiendo: "Guardando…",
  "sin-conexion": "Sin internet",
  reingresar: "Entrá de nuevo",
  error: "Con problemas",
};

export default function NubeConfigRow() {
  const [abierto, setAbierto] = useState(false);
  const { estado } = useNube();
  if (!NUBE_DISPONIBLE) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="ios-press flex w-full items-center gap-3 border-b border-surface-line p-3.5"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Cloud size={17} />
        </span>
        <span className="flex-1 text-left text-[14px] font-medium text-ink">Copia en la nube</span>
        <span className="text-[13px] text-ink-soft">{RESUMEN[estado]}</span>
        <ChevronRight size={18} className="text-ink-faint" />
      </button>
      <NubeSheet abierto={abierto} onCerrar={() => setAbierto(false)} />
    </>
  );
}
