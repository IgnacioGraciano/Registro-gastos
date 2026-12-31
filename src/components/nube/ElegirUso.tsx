"use client";

import { useState } from "react";
import { Eye, Smartphone, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { formatearMomento } from "@/lib/nube/fecha";
import { soloMirar, subirLoDeAca, useNube, usarEsteDispositivo } from "@/lib/nube/sync";

/** Se muestra al entrar en un dispositivo que no es el que venía cargando. */
export default function ElegirUso() {
  const { ultimaCopia, bienvenida } = useNube();
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState<{ texto: string; hacer: () => Promise<void> } | null>(null);
  const tieneDatos = !bienvenida;

  function elegir(hacer: () => Promise<void>, aviso: string) {
    if (tieneDatos && !confirmar) {
      setConfirmar({ texto: aviso, hacer });
      return;
    }
    setOcupado(true);
    hacer().catch(() => {
      setOcupado(false);
      setConfirmar(null);
    });
  }

  if (ocupado) {
    return <p className="py-8 text-center text-[14px] text-ink-soft">Un momento, estoy pasando tus datos…</p>;
  }

  if (confirmar) {
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-ios bg-expense-soft p-3.5 text-[13px] leading-snug text-ink">{confirmar.texto}</p>
        <button
          type="button"
          onClick={() => elegir(confirmar.hacer, confirmar.texto)}
          className="ios-press w-full rounded-ios bg-expense py-3.5 text-[15px] font-bold text-white"
        >
          Sí, continuar
        </button>
        <button
          type="button"
          onClick={() => setConfirmar(null)}
          className="ios-press w-full py-2 text-[13px] font-semibold text-ink-soft"
        >
          Cancelar
        </button>
      </div>
    );
  }

  const pisaLocal =
    "Los datos que hay ahora en este dispositivo se reemplazan por los de la nube. No se puede deshacer.";

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] leading-snug text-ink-soft">
        Hay una copia hecha desde otro dispositivo
        {ultimaCopia ? ` (${formatearMomento(ultimaCopia)})` : ""}. {tieneDatos ? "Todavía no cambié nada. ¿Con qué datos seguís?" : "¿Cómo querés usar este?"}
      </p>
      <div className="divide-y divide-surface-line overflow-hidden rounded-ios-lg bg-surface shadow-card">
        {tieneDatos && (
          <Opcion
            Icono={Upload}
            titulo="Quedarme con lo de este dispositivo"
            detalle="No se borra nada: se sube lo que hay acá y la copia anterior queda guardada."
            onClick={() =>
              elegir(
                subirLoDeAca,
                "Lo que hay en este dispositivo pasa a ser lo actual en la nube. Las copias anteriores quedan guardadas."
              )
            }
          />
        )}
        <Opcion
          Icono={Smartphone}
          titulo={tieneDatos ? "Reemplazar por lo de la nube" : "Cargar desde acá"}
          detalle={
            tieneDatos
              ? "Borra lo que hay acá, trae la copia y seguís cargando desde acá."
              : "Trae tus datos. El dispositivo anterior deja de guardar copias."
          }
          onClick={() => elegir(usarEsteDispositivo, pisaLocal)}
        />
        <Opcion
          Icono={Eye}
          titulo={tieneDatos ? "Reemplazar y sólo mirar" : "Sólo mirar acá"}
          detalle={
            tieneDatos
              ? "Borra lo que hay acá y muestra la copia, sin modificar nada."
              : "Ves lo mismo que en el celu, sin modificar nada."
          }
          onClick={() => elegir(soloMirar, pisaLocal)}
        />
      </div>
    </div>
  );
}

function Opcion(props: { Icono: LucideIcon; titulo: string; detalle: string; onClick: () => void }) {
  return (
    <button type="button" onClick={props.onClick} className="ios-press flex w-full items-center gap-3 p-3.5 text-left">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        <props.Icono size={17} />
      </span>
      <span className="flex-1">
        <span className="block text-[14px] font-medium text-ink">{props.titulo}</span>
        <span className="block text-[12px] leading-snug text-ink-soft">{props.detalle}</span>
      </span>
    </button>
  );
}
