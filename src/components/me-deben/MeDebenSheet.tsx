"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  agruparPorPersona,
  transaccionesRepo,
  useCollection,
  useMoneda,
  type PersonaConSaldo,
} from "@/lib/db";
import { formatFechaRelativa, formatMonto } from "@/lib/format";
import BottomSheet from "@/components/BottomSheet";
import DetallePersona, { describirMovimiento } from "./DetallePersona";
import FormularioMovimiento from "./FormularioMovimiento";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
}

type Vista = "lista" | "detalle" | "di" | "devolvio";

const ID_FORMULARIO = "form-me-deben";

export default function MeDebenSheet({ abierto, onCerrar }: Props) {
  const moneda = useMoneda();
  const transacciones = useCollection(transaccionesRepo);
  const [vista, setVista] = useState<Vista>("lista");
  const [clave, setClave] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) {
      setVista("lista");
      setClave(null);
    }
  }, [abierto]);

  const personas = agruparPorPersona(transacciones);
  const total = personas.reduce((acc, p) => acc + Math.max(0, p.saldo), 0);
  const persona = personas.find((p) => p.clave === clave);
  // Si se borra el último movimiento de una persona, deja de existir: se vuelve a la lista.
  const vistaActual: Vista = persona ? vista : "lista";

  if (vistaActual !== "lista" && persona) {
    const enFormulario = vistaActual !== "detalle";
    return (
      <BottomSheet
        abierto={abierto}
        onCerrar={onCerrar}
        onVolver={() => setVista(enFormulario ? "detalle" : "lista")}
        titulo={
          vistaActual === "di"
            ? `Le di a ${persona.nombre}`
            : vistaActual === "devolvio"
              ? `${persona.nombre} me devolvió`
              : persona.nombre
        }
        footer={
          enFormulario ? (
            <button
              type="submit"
              form={ID_FORMULARIO}
              className="ios-press w-full rounded-ios bg-accent py-3 text-[14px] font-bold text-white"
            >
              Guardar
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVista("di")}
                className="ios-press flex-1 rounded-ios border border-surface-line py-3 text-[14px] font-semibold text-ink"
              >
                Le di más
              </button>
              {persona.saldo > 0 && (
                <button
                  type="button"
                  onClick={() => setVista("devolvio")}
                  className="ios-press flex-1 rounded-ios bg-accent py-3 text-[14px] font-bold text-white"
                >
                  Me devolvió
                </button>
              )}
            </div>
          )
        }
      >
        {enFormulario ? (
          <FormularioMovimiento
            key={vistaActual}
            id={ID_FORMULARIO}
            persona={persona}
            sentido={vistaActual === "di" ? "di" : "devolvio"}
            onGuardado={() => setVista("detalle")}
          />
        ) : (
          <DetallePersona key={persona.clave} persona={persona} />
        )}
      </BottomSheet>
    );
  }

  return (
    <BottomSheet abierto={abierto} onCerrar={onCerrar} titulo="Me deben">
      <div className="flex flex-col gap-3">
        {total > 0 && (
          <div className="rounded-ios-lg bg-surface p-4 text-center shadow-card">
            <p className="text-[12px] text-ink-faint">En total te deben</p>
            <p className="figure-amount mt-0.5 text-[28px] font-bold text-gold">
              {formatMonto(total, moneda)}
            </p>
          </div>
        )}

        {personas.map((p) => (
          <FilaPersona
            key={p.clave}
            persona={p}
            onAbrir={() => {
              setClave(p.clave);
              setVista("detalle");
            }}
          />
        ))}

        {total <= 0 && (
          <p className="px-4 py-3 text-center text-[13px] leading-snug text-ink-faint">
            Nadie te debe plata. Cuando le des a alguien, cargalo desde Nueva Carga, en “Me deben”.
          </p>
        )}
      </div>
    </BottomSheet>
  );
}

function FilaPersona({ persona, onAbrir }: { persona: PersonaConSaldo; onAbrir: () => void }) {
  const moneda = useMoneda();
  const ultimo = persona.movimientos[0];

  return (
    <button
      type="button"
      onClick={onAbrir}
      className="ios-press flex items-center gap-3 rounded-ios bg-surface p-3 text-left shadow-card"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-soft text-[16px] font-semibold uppercase text-gold">
        {persona.nombre.charAt(0)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-ink">{persona.nombre}</span>
        <span className="block truncate text-[12px] text-ink-faint">
          {describirMovimiento(ultimo)} · {formatFechaRelativa(ultimo.fecha)}
        </span>
      </span>
      {persona.saldo > 0 ? (
        <span className="figure-amount shrink-0 text-[14px] font-semibold text-ink">
          {formatMonto(persona.saldo, moneda)}
        </span>
      ) : (
        <span className="shrink-0 text-[12.5px] font-medium text-accent">Al día</span>
      )}
      <ChevronRight size={16} className="shrink-0 text-ink-faint" />
    </button>
  );
}
