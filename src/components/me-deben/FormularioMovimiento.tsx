"use client";

import { useState } from "react";
import { Calendar, Wallet } from "lucide-react";
import {
  billeterasRepo,
  registrarDevolucion,
  registrarEntrega,
  useCollection,
  useMoneda,
  type PersonaConSaldo,
} from "@/lib/db";
import {
  formatMonto,
  formatearMontoEnVivo,
  hoyISO,
  limpiarMontoEscrito,
  rawANumero,
} from "@/lib/format";

interface Props {
  /** Para poder enviar el formulario desde el botón fijo de la hoja. */
  id: string;
  persona: PersonaConSaldo;
  sentido: "di" | "devolvio";
  onGuardado: () => void;
}

export default function FormularioMovimiento({ id, persona, sentido, onGuardado }: Props) {
  const moneda = useMoneda();
  const billeteras = useCollection(billeterasRepo).filter((b) => !b.tarjeta);
  const [raw, setRaw] = useState("");
  const [billeteraId, setBilleteraId] = useState<string | null>(null);
  const [fecha, setFecha] = useState(hoyISO());
  const [descripcion, setDescripcion] = useState("");
  const [error, setError] = useState<string | null>(null);

  const monto = rawANumero(raw);
  const deMas = sentido === "devolvio" ? monto - persona.saldo : 0;

  function guardar() {
    if (monto <= 0) return setError("Ingresá un monto.");
    if (!billeteraId) return setError("Elegí una cuenta.");
    if (!fecha) return setError("Elegí una fecha.");
    try {
      const datos = { persona: persona.nombre, monto, billeteraId, fecha, descripcion };
      if (sentido === "di") registrarEntrega(datos);
      else registrarDevolucion(datos);
      onGuardado();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    }
  }

  return (
    <form
      id={id}
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <label htmlFor={`${id}-monto`} className="mb-1 block text-[13px] font-semibold text-ink">
          Monto
        </label>
        <input
          id={`${id}-monto`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={raw === "" ? "" : formatearMontoEnVivo(raw)}
          onChange={(e) => {
            setError(null);
            setRaw(limpiarMontoEscrito(e.target.value));
          }}
          placeholder="0"
          autoFocus
          className="figure-amount w-full rounded-ios bg-surface p-3 text-center text-[22px] font-semibold text-ink outline-none placeholder:text-ink-faint"
        />
        {sentido === "devolvio" && (
          <div className="mt-2 flex items-center justify-between gap-2 px-1">
            <p className="text-[12px] text-ink-faint">
              {deMas > 0
                ? `Son ${formatMonto(deMas, moneda)} de más: cuentan como ingreso.`
                : `Te debe ${formatMonto(persona.saldo, moneda)}.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRaw(String(persona.saldo).replace(".", ","));
              }}
              className="ios-press shrink-0 rounded-full bg-gold-soft px-3 py-1.5 text-[12px] font-semibold text-gold"
            >
              Devolvió todo
            </button>
          </div>
        )}
      </div>

      <div>
        <p className="mb-2 text-[13px] font-semibold text-ink">
          {sentido === "di" ? "¿De qué cuenta sale?" : "¿A qué cuenta vuelve?"}
        </p>
        <div className="flex flex-wrap gap-2">
          {billeteras.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setError(null);
                setBilleteraId(b.id);
              }}
              className={`ios-press flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium shadow-card ${
                billeteraId === b.id ? "bg-brand text-white" : "bg-surface text-ink"
              }`}
            >
              <Wallet size={14} />
              {b.nombre}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-fecha`} className="mb-1 block text-[13px] font-semibold text-ink">
          Fecha
        </label>
        <div className="flex items-center gap-2 rounded-ios bg-surface p-3">
          <Calendar size={16} className="text-ink-soft" />
          <input
            id={`${id}-fecha`}
            type="date"
            value={fecha}
            max={hoyISO()}
            onChange={(e) => setFecha(e.target.value)}
            className="flex-1 bg-transparent text-[14px] text-ink outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-desc`} className="mb-1 block text-[13px] font-semibold text-ink">
          Descripción (opcional)
        </label>
        <input
          id={`${id}-desc`}
          type="text"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          maxLength={60}
          className="w-full rounded-ios bg-surface p-3 text-[14px] text-ink outline-none"
        />
      </div>

      {error && <p className="text-center text-[12.5px] font-medium text-expense">{error}</p>}
    </form>
  );
}
