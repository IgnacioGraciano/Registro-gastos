"use client";

import { useEffect, useState } from "react";
import { billeterasRepo, pagarResumen, useCollection, useMoneda, type Resumen } from "@/lib/db";
import { formatMonto, nombreMes, numeroARaw, rawANumero } from "@/lib/format";
import BottomSheet from "@/components/BottomSheet";
import CampoMonto from "@/components/CampoMonto";

interface Props {
  tarjetaId: string;
  /** null = cerrada. */
  resumen: Resumen | null;
  onCerrar: () => void;
}

export default function PagarResumenSheet({ tarjetaId, resumen, onCerrar }: Props) {
  const moneda = useMoneda();
  const cuentas = useCollection(billeterasRepo).filter((b) => !b.tarjeta);
  const [raw, setRaw] = useState("");
  const [origenId, setOrigenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resumen) return;
    setRaw(numeroARaw(resumen.pendiente));
    setOrigenId(null);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumen?.mes]);

  if (!resumen) return null;

  const monto = rawANumero(raw);
  const puede = monto > 0 && monto <= resumen.pendiente && origenId !== null;

  function pagar() {
    if (!resumen || !origenId) return;
    try {
      pagarResumen(tarjetaId, resumen.mes, origenId, monto);
      onCerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el pago.");
    }
  }

  return (
    <BottomSheet
      abierto
      onCerrar={onCerrar}
      titulo={`Pagar resumen de ${nombreMes(resumen.mes)}`}
      footer={
        <button
          type="button"
          onClick={pagar}
          disabled={!puede}
          className={`ios-press w-full rounded-ios py-3.5 text-[15px] font-bold text-white ${
            puede ? "bg-accent" : "bg-brand/25"
          }`}
        >
          Registrar pago
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <CampoMonto
            raw={raw}
            onCambio={setRaw}
            etiqueta="Monto a pagar"
            className="figure-amount w-full rounded-ios bg-surface p-3.5 text-center text-[24px] font-semibold text-ink shadow-card outline-none"
          />
          <p className={`mt-2 text-center text-[12.5px] ${monto > resumen.pendiente ? "text-expense" : "text-ink-soft"}`}>
            {monto > resumen.pendiente
              ? `Es más de lo que falta pagar (${formatMonto(resumen.pendiente, moneda)}).`
              : monto < resumen.pendiente
                ? `Te quedan ${formatMonto(resumen.pendiente - monto, moneda)} sin pagar.`
                : "Es el total de lo que falta pagar."}
          </p>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">¿Desde qué cuenta?</p>
          <div className="flex flex-wrap gap-2">
            {cuentas.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={origenId === b.id}
                onClick={() => setOrigenId(b.id)}
                className={`ios-press rounded-full px-3.5 py-2 text-[13px] font-medium shadow-card ${
                  origenId === b.id ? "bg-accent text-white" : "bg-surface text-ink"
                }`}
              >
                {b.nombre}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[12.5px] leading-snug text-ink-soft">
          Baja el saldo de esa cuenta. No suma otro gasto: cada compra ya está contada.
        </p>
        {error && <p className="text-center text-[12.5px] font-medium text-expense">{error}</p>}
      </div>
    </BottomSheet>
  );
}
