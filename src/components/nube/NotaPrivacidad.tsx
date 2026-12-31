"use client";

import { ShieldCheck } from "lucide-react";
import { useNube } from "@/lib/nube/sync";

/** Dice siempre la verdad sobre dónde están los datos, según esté o no activada la nube. */
export default function NotaPrivacidad() {
  const { estado } = useNube();
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-ios bg-accent-soft p-3.5">
      <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent" />
      <p className="text-[12.5px] leading-snug text-ink-soft">
        {estado === "desconectado"
          ? "Tus datos se guardan únicamente en este dispositivo. Nada se envía a servidores externos."
          : "Tus datos se guardan en este dispositivo y en tu copia de Google Firebase, a la que sólo entra tu cuenta."}
      </p>
    </div>
  );
}
