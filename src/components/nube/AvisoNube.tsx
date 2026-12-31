"use client";

import { useEffect, useState } from "react";
import { CloudOff, Eye } from "lucide-react";
import { EVENTO_SOLO_LECTURA } from "@/lib/db";
import { useNube } from "@/lib/nube/sync";
import NubeSheet from "./NubeSheet";

/** Avisa sólo cuando hay algo que saber: que acá se mira, o que la copia dejó de hacerse. */
export default function AvisoNube() {
  const { rol, estado, bienvenida } = useNube();
  const [abierto, setAbierto] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);

  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>;
    const avisar = () => {
      setBloqueado(true);
      clearTimeout(espera);
      espera = setTimeout(() => setBloqueado(false), 3500);
    };
    window.addEventListener(EVENTO_SOLO_LECTURA, avisar);
    return () => {
      clearTimeout(espera);
      window.removeEventListener(EVENTO_SOLO_LECTURA, avisar);
    };
  }, []);

  const problema = estado === "reingresar" || estado === "elegir" || estado === "error";
  const visible = !bienvenida && (problema || rol === "lector");

  let texto = "Acá sólo se mira";
  if (bloqueado) texto = "No se guardó: acá sólo se mira";
  else if (estado === "reingresar") texto = "La copia se cortó. Entrá de nuevo";
  else if (estado === "elegir") texto = "Este dispositivo no está guardando copias";
  else if (estado === "error") texto = "No se pudo hacer la copia";

  return (
    <>
      {visible && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className={`ios-press absolute inset-x-0 z-[110] mx-auto flex w-fit items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-semibold text-ink shadow-card ${
            problema || bloqueado ? "bg-expense-soft" : "bg-surface-raised"
          }`}
          style={{ bottom: "calc(var(--tabbar-height) + var(--safe-bottom) + 30px)" }}
        >
          {problema ? <CloudOff size={15} className="text-expense" /> : <Eye size={15} className="text-accent" />}
          {texto}
        </button>
      )}
      <NubeSheet abierto={abierto} onCerrar={() => setAbierto(false)} />
    </>
  );
}
