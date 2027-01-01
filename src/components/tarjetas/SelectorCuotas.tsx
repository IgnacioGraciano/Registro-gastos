"use client";

import { useEffect, useState } from "react";
import { MAX_CUOTAS, planificarCompra, useMoneda, type CuentaTarjeta } from "@/lib/db";
import { formatMonto, nombreMes } from "@/lib/format";

const HABITUALES = [1, 3, 6, 12];

interface Props {
  tarjeta: CuentaTarjeta;
  /** Total de la compra. */
  monto: number;
  /** Día de la compra. */
  fecha: string;
  /** 0 = eligió "Otra" y todavía no escribió cuántas. */
  cuotas: number;
  onCambio: (cuotas: number) => void;
  /** Al editar, las cuotas ya dadas por pagas se mantienen: no hace falta avisarlo. */
  editando?: boolean;
}

/** En cuántas cuotas es la compra, y en qué meses va a contar. */
export default function SelectorCuotas({ tarjeta, monto, fecha, cuotas, onCambio, editando }: Props) {
  const moneda = useMoneda();
  const [otra, setOtra] = useState(cuotas > 0 && !HABITUALES.includes(cuotas));
  useEffect(() => {
    if (cuotas > 0) setOtra((actual) => actual || !HABITUALES.includes(cuotas));
  }, [cuotas]);

  function nota(): string {
    if (monto <= 0 || cuotas < 1) return "Poné el total: cada cuota cuenta en su mes.";
    const plan = planificarCompra(tarjeta, monto, cuotas, fecha);
    const primero = nombreMes(plan.meses[0]);
    const base =
      cuotas === 1
        ? `Cuenta como gasto en ${primero}, cuando pagás el resumen.`
        : `${cuotas} cuotas de ${formatMonto(monto / cuotas, moneda)}. La primera cuenta en ${primero}.`;
    if (editando || plan.yaPagas === 0) return base;
    return `${base} ${
      plan.yaPagas === 1 ? "Una ya venció y la doy por pagada." : `${plan.yaPagas} ya vencieron y las doy por pagadas.`
    }`;
  }

  const chip = (activo: boolean) =>
    `ios-press h-9 flex-1 rounded-full text-[13px] font-semibold ${
      activo ? "bg-accent text-white" : "bg-surface text-ink"
    }`;

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <span className="mr-1 text-[13px] font-semibold text-ink">Cuotas</span>
        {HABITUALES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={!otra && cuotas === n}
            aria-label={n === 1 ? "1 cuota" : `${n} cuotas`}
            onClick={() => {
              setOtra(false);
              onCambio(n);
            }}
            className={chip(!otra && cuotas === n)}
          >
            {n}
          </button>
        ))}
        {otra ? (
          <input
            type="text"
            inputMode="numeric"
            autoFocus={cuotas === 0}
            aria-label="Cantidad de cuotas"
            placeholder="Cant."
            value={cuotas > 0 ? String(cuotas) : ""}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, "").slice(0, 2));
              onCambio(Math.min(n, MAX_CUOTAS));
            }}
            className="h-9 w-16 rounded-full bg-accent text-center text-[16px] font-semibold text-white outline-none placeholder:text-[13px] placeholder:text-white/70"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setOtra(true);
              onCambio(0);
            }}
            className={chip(false)}
          >
            Otra
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">{nota()}</p>
    </div>
  );
}
