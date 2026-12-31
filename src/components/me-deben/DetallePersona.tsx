"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Trash2, X } from "lucide-react";
import {
  billeterasRepo,
  categoriasRepo,
  eliminarMovimientoPersona,
  pasarAGasto,
  useCollection,
  useMoneda,
  NOMBRE_CATEGORIA_GANANCIA_PRESTAMO,
  type PersonaConSaldo,
  type Transaccion,
} from "@/lib/db";
import { formatFechaRelativa, formatMonto, hoyISO } from "@/lib/format";

/** Texto corto de un movimiento con una persona ("Le diste", "Te devolvió"...). */
export function describirMovimiento(t: Transaccion): string {
  if (t.perdidaId) return "Lo pasaste a gasto";
  if (t.tipo === "gasto") return "Le diste";
  const categoria = categoriasRepo.getById(t.categoriaId);
  return categoria?.nombre === NOMBRE_CATEGORIA_GANANCIA_PRESTAMO
    ? "Te devolvió de más"
    : "Te devolvió";
}

export default function DetallePersona({ persona }: { persona: PersonaConSaldo }) {
  const moneda = useMoneda();
  const billeteras = useCollection(billeterasRepo);
  const [confirmarEliminarId, setConfirmarEliminarId] = useState<string | null>(null);
  const [confirmarGasto, setConfirmarGasto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function ejecutar(accion: () => void) {
    try {
      accion();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el cambio.");
    }
    setConfirmarEliminarId(null);
    setConfirmarGasto(false);
  }

  function textoConfirmacion(t: Transaccion): string {
    if (t.perdidaId) return "¿Eliminarlo? Deja de contar como gasto y te lo vuelve a deber.";
    const cuenta = billeteras.find((b) => b.id === t.billeteraId)?.nombre;
    const monto = formatMonto(t.monto, moneda);
    if (!cuenta) return `¿Eliminar este movimiento de ${monto}?`;
    return t.tipo === "gasto"
      ? `¿Eliminarlo? Vuelven ${monto} a ${cuenta}, como si no se lo hubieras dado.`
      : `¿Eliminarlo? Se descuentan ${monto} de ${cuenta}, como si no te lo hubiera devuelto.`;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-1">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gold-soft text-[22px] font-semibold uppercase text-gold">
          {persona.nombre.charAt(0)}
        </span>
        {persona.saldo > 0 ? (
          <>
            <p className="mt-1 text-[12px] text-ink-faint">Te debe</p>
            <p className="figure-amount text-[30px] font-bold leading-tight text-gold">
              {formatMonto(persona.saldo, moneda)}
            </p>
          </>
        ) : (
          <p className="mt-1 text-[15px] font-semibold text-accent">Al día: no te debe nada</p>
        )}
      </div>

      <div className="overflow-hidden rounded-ios bg-surface shadow-card">
        {persona.movimientos.map((t, i) => {
          const leDiste = t.tipo === "gasto";
          const confirmando = confirmarEliminarId === t.id;
          const cuenta = billeteras.find((b) => b.id === t.billeteraId)?.nombre;
          const deMas = describirMovimiento(t) === "Te devolvió de más";
          const detalles = t.perdidaId
            ? [t.descripcion]
            : deMas
              ? ["Cuenta como ingreso"]
              : [cuenta, t.descripcion];
          return (
            <div key={t.id} className={i > 0 ? "border-t border-surface-line" : ""}>
              <div className="flex items-center gap-3 p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-line text-ink-soft">
                  {leDiste ? (
                    <ArrowUpRight size={16} />
                  ) : t.perdidaId ? (
                    <X size={16} />
                  ) : (
                    <ArrowDownLeft size={16} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ink">{describirMovimiento(t)}</p>
                  <p className="truncate text-[12px] text-ink-faint">
                    {[formatFechaRelativa(t.fecha), ...detalles].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span
                  className={`figure-amount shrink-0 text-[14px] font-semibold ${
                    leDiste ? "text-ink" : t.perdidaId ? "text-expense" : "text-accent"
                  }`}
                >
                  {leDiste ? "" : "−"}
                  {formatMonto(t.monto, moneda)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setConfirmarGasto(false);
                    setConfirmarEliminarId(confirmando ? null : t.id);
                  }}
                  aria-label={`Eliminar: ${describirMovimiento(t)} ${formatMonto(t.monto, moneda)}`}
                  className="ios-press -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {confirmando && (
                <Confirmacion
                  texto={textoConfirmacion(t)}
                  accion="Sí, eliminar"
                  onCancelar={() => setConfirmarEliminarId(null)}
                  onConfirmar={() => ejecutar(() => eliminarMovimientoPersona(t.id))}
                />
              )}
            </div>
          );
        })}
      </div>

      {error && <p className="text-center text-[12.5px] font-medium text-expense">{error}</p>}

      <p className="text-center text-[12px] text-ink-faint">
        Lo que le das y te devuelve no cuenta como gasto ni como ingreso.
      </p>

      {persona.saldo > 0 &&
        (confirmarGasto ? (
          <div className="overflow-hidden rounded-ios bg-surface pt-3">
            <Confirmacion
              texto={`¿Pasar ${formatMonto(persona.saldo, moneda)} a gasto? Suma a los gastos de hoy y ${persona.nombre} queda al día. El saldo de tus cuentas no cambia.`}
              accion="Pasar a gasto"
              onCancelar={() => setConfirmarGasto(false)}
              onConfirmar={() => ejecutar(() => pasarAGasto(persona.nombre, hoyISO()))}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setConfirmarEliminarId(null);
              setConfirmarGasto(true);
            }}
            className="ios-press w-full py-2 text-[12.5px] font-semibold text-expense"
          >
            No me lo va a devolver: pasarlo a gasto
          </button>
        ))}
    </div>
  );
}

function Confirmacion({
  texto,
  accion,
  onCancelar,
  onConfirmar,
}: {
  texto: string;
  accion: string;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <div className="mx-3 mb-3 rounded-[16px] bg-expense-soft p-3">
      <p className="mb-2 text-center text-[12.5px] font-medium text-expense">{texto}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancelar}
          className="ios-press flex-1 rounded-ios bg-surface py-2 text-[13px] font-semibold text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirmar}
          className="ios-press flex-1 rounded-ios bg-expense py-2 text-[13px] font-semibold text-white"
        >
          {accion}
        </button>
      </div>
    </div>
  );
}
