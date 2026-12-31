"use client";

import { useState } from "react";
import { HandCoins } from "lucide-react";
import { agruparPorPersona, transaccionesRepo, useCollection } from "@/lib/db";
import MeDebenSheet from "./MeDebenSheet";

/** Botón del dashboard con la cantidad de personas que te deben plata. */
export default function MeDebenButton() {
  const transacciones = useCollection(transaccionesRepo);
  const [abierto, setAbierto] = useState(false);
  const cantidad = agruparPorPersona(transacciones).filter((p) => p.saldo > 0).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={cantidad > 0 ? `Me deben: ${cantidad}` : "Me deben"}
        className="ios-press relative flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-soft shadow-card"
      >
        <HandCoins size={17} />
        {cantidad > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-surface-base">
            {cantidad}
          </span>
        )}
      </button>

      <MeDebenSheet abierto={abierto} onCerrar={() => setAbierto(false)} />
    </>
  );
}
