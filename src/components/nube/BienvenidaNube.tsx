"use client";

import { Cloud } from "lucide-react";
import { empezarDeCero, useNube } from "@/lib/nube/sync";
import BotonGoogle from "./BotonGoogle";
import ElegirUso from "./ElegirUso";

/** Primera pantalla en un dispositivo sin datos: recuperar lo de la nube o arrancar de cero. */
export default function BienvenidaNube() {
  const { bienvenida, estado, error } = useNube();
  if (!bienvenida) return null;
  const eligiendo = estado === "elegir";

  return (
    <div className="absolute inset-0 z-[90] flex flex-col justify-between overflow-y-auto bg-surface-base px-6 pb-[calc(var(--safe-bottom)+32px)] pt-[calc(var(--safe-top)+88px)]">
      <div className="flex flex-col items-center text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Cloud size={36} />
        </span>
        <h1 className="mt-6 text-[24px] font-semibold text-ink">
          {eligiendo ? "Encontré tus datos" : "¿Ya usabas la app?"}
        </h1>
        {!eligiendo && (
          <p className="mt-2 text-[14px] leading-snug text-ink-soft">
            Entrá con la misma cuenta y recuperás tus cuentas, movimientos y categorías.
          </p>
        )}
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {error && <p className="text-center text-[13px] font-medium text-expense">{error}</p>}
        {estado === "sin-conexion" && (
          <p className="text-center text-[13px] text-ink-soft">No hay conexión. Probá de nuevo en un rato.</p>
        )}
        {eligiendo ? (
          <ElegirUso />
        ) : (
          <>
            <BotonGoogle />
            <button
              type="button"
              onClick={empezarDeCero}
              className="ios-press py-3 text-[14px] font-semibold text-ink-soft"
            >
              Empezar de cero
            </button>
          </>
        )}
      </div>
    </div>
  );
}
