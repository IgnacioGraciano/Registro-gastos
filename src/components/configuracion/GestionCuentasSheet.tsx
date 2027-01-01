"use client";

import { useState } from "react";
import { ChevronRight, CreditCard, Pencil, Plus, RotateCcw, Trash2, Wallet } from "lucide-react";
import {
  billeterasRepo,
  contarMovimientosDeBilletera,
  eliminarBilleteraSegura,
  motivoNoSePuedeEliminarBilletera,
  useCollection,
  useMoneda,
  type Billetera,
} from "@/lib/db";
import { todoONada } from "@/lib/db/storage";
import { formatMonto, numeroARaw, rawANumero } from "@/lib/format";
import BottomSheet from "@/components/BottomSheet";
import CampoMonto from "@/components/CampoMonto";
import TarjetaFormSheet from "@/components/tarjetas/TarjetaFormSheet";
import TarjetaOverlay from "@/components/tarjetas/TarjetaOverlay";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
}

export default function GestionCuentasSheet({ abierto, onCerrar }: Props) {
  const billeteras = useCollection(billeterasRepo);
  const moneda = useMoneda();

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nombreEditado, setNombreEditado] = useState("");
  const [saldoEditado, setSaldoEditado] = useState("");

  const [nombreNueva, setNombreNueva] = useState("");
  const [saldoNueva, setSaldoNueva] = useState("");

  const [creandoTarjeta, setCreandoTarjeta] = useState(false);
  const [tarjetaAbierta, setTarjetaAbierta] = useState<string | null>(null);

  const [confirmarReset, setConfirmarReset] = useState(false);
  const [confirmarEliminarId, setConfirmarEliminarId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function empezarEdicion({ id, nombre, saldo }: Billetera) {
    setEditandoId(id);
    setNombreEditado(nombre);
    setSaldoEditado(numeroARaw(saldo));
    setError(null);
  }

  function guardarEdicion() {
    if (!editandoId) return;
    if (!/\d/.test(saldoEditado)) {
      setError("Ingresá un número válido.");
      return;
    }
    try {
      const id = editandoId;
      todoONada(() => {
        billeterasRepo.renombrar(id, nombreEditado);
        billeterasRepo.establecerSaldo(id, rawANumero(saldoEditado));
      });
      setEditandoId(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la cuenta.");
    }
  }

  /** Primer toque en el tacho: o avisa por qué no se puede, o pide confirmación. */
  function pedirEliminar(id: string) {
    const motivo = motivoNoSePuedeEliminarBilletera(id);
    if (motivo) {
      setConfirmarEliminarId(null);
      setError(motivo);
      return;
    }
    setError(null);
    setConfirmarEliminarId(id);
  }

  function confirmarEliminar() {
    if (!confirmarEliminarId) return;
    try {
      eliminarBilleteraSegura(confirmarEliminarId);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la cuenta.");
    }
    setConfirmarEliminarId(null);
  }

  function crear() {
    const nombre = nombreNueva.trim();
    if (!nombre) return;
    try {
      billeterasRepo.crear(nombre, rawANumero(saldoNueva));
      setNombreNueva("");
      setSaldoNueva("");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la cuenta.");
    }
  }

  function restablecerTodas() {
    // Las tarjetas no: su saldo es lo que falta pagar de cada compra.
    try {
      todoONada(() =>
        billeteras.filter((b) => !b.tarjeta).forEach((b) => billeterasRepo.establecerSaldo(b.id, 0))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron restablecer los saldos.");
    }
    setConfirmarReset(false);
  }

  return (
    <BottomSheet abierto={abierto} onCerrar={onCerrar} titulo="Cuentas">
      <div className="flex flex-col gap-4">
        {/* Lista de cuentas */}
        <div className="flex flex-col gap-2">
          {billeteras.length === 0 && (
            <p className="py-2 text-center text-[13px] text-ink-faint">Todavía no hay cuentas.</p>
          )}
          {billeteras.map((b) => {
            const editando = editandoId === b.id;
            return (
              <div key={b.id} className="rounded-ios bg-surface p-3 shadow-card">
                {editando ? (
                  <div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={nombreEditado}
                        onChange={(e) => setNombreEditado(e.target.value)}
                        aria-label="Nombre de la cuenta"
                        maxLength={30}
                        className="min-w-0 flex-1 rounded-ios bg-surface-base p-2.5 text-[14px] text-ink outline-none"
                      />
                      <CampoMonto
                        raw={saldoEditado}
                        onCambio={setSaldoEditado}
                        etiqueta={`Saldo de ${b.nombre}`}
                        permiteNegativo
                        className="figure-amount w-32 rounded-ios bg-surface-base p-2.5 text-right text-[14px] text-ink outline-none"
                      />
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditandoId(null)}
                        className="ios-press flex-1 rounded-ios bg-surface-line py-2 text-[13px] font-semibold text-ink"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={guardarEdicion}
                        className="ios-press flex-1 rounded-ios bg-accent py-2 text-[13px] font-semibold text-white"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-line text-ink-soft">
                      {b.tarjeta ? <CreditCard size={16} /> : <Wallet size={16} />}
                    </span>
                    {b.tarjeta ? (
                      <button
                        type="button"
                        onClick={() => setTarjetaAbierta(b.id)}
                        className="ios-press flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium text-ink">{b.nombre}</span>
                          <span className="block text-[12px] text-ink-soft">
                            {b.saldo < 0 ? `Debés ${formatMonto(-b.saldo, moneda)}` : "No debés nada"}
                          </span>
                        </span>
                        <ChevronRight size={16} className="shrink-0 text-ink-soft" />
                      </button>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink">{b.nombre}</span>
                        <span className="figure-amount text-[14px] font-semibold text-ink">
                          {formatMonto(b.saldo, moneda)}
                        </span>
                        <button
                          type="button"
                          onClick={() => empezarEdicion(b)}
                          aria-label={`Editar ${b.nombre}`}
                          className="ios-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-line text-ink-soft"
                        >
                          <Pencil size={13} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => pedirEliminar(b.id)}
                      aria-label={`Eliminar ${b.nombre}`}
                      className="ios-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-expense-soft text-expense"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}

                {confirmarEliminarId === b.id && (
                  <div className="mt-3 rounded-ios bg-expense-soft p-3">
                    <p className="mb-2 text-center text-[12.5px] font-medium text-expense">
                      {(() => {
                        const movimientos = contarMovimientosDeBilletera(b.id);
                        return movimientos > 0
                          ? `¿Eliminar "${b.nombre}"? Sus ${movimientos} movimiento${movimientos > 1 ? "s" : ""} quedan en el historial, pero sin cuenta asignada.`
                          : `¿Eliminar "${b.nombre}"?`;
                      })()}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmarEliminarId(null)}
                        className="ios-press flex-1 rounded-ios bg-surface py-2 text-[13px] font-semibold text-ink"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={confirmarEliminar}
                        className="ios-press flex-1 rounded-ios bg-expense py-2 text-[13px] font-semibold text-white"
                      >
                        Sí, eliminar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {error && <p className="text-center text-[12.5px] font-medium text-expense">{error}</p>}

        {/* Alta de cuenta nueva */}
        <div className="rounded-ios-lg bg-surface p-3.5 shadow-card">
          <p className="mb-2 text-[13px] font-semibold text-ink">Nueva cuenta</p>
          <div className="mb-2 flex gap-2">
            <input
              type="text"
              value={nombreNueva}
              onChange={(e) => setNombreNueva(e.target.value)}
              placeholder="Nombre, ej: Galicia"
              maxLength={30}
              className="min-w-0 flex-1 rounded-ios bg-surface-base p-2.5 text-[14px] text-ink outline-none placeholder:text-ink-faint"
            />
            <CampoMonto
              raw={saldoNueva}
              onCambio={setSaldoNueva}
              etiqueta="Saldo inicial"
              placeholder="Saldo"
              permiteNegativo
              className="figure-amount w-24 rounded-ios bg-surface-base p-2.5 text-right text-[14px] text-ink outline-none placeholder:text-ink-faint"
            />
          </div>
          <button
            type="button"
            onClick={crear}
            disabled={!nombreNueva.trim()}
            className={`ios-press flex w-full items-center justify-center gap-1.5 rounded-ios py-2.5 text-[14px] font-bold text-white ${
              nombreNueva.trim() ? "bg-brand" : "bg-brand/25"
            }`}
          >
            <Plus size={16} />
            Crear cuenta
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCreandoTarjeta(true)}
          className="ios-press flex items-center justify-center gap-2 rounded-ios bg-surface py-3.5 text-[14px] font-semibold text-accent shadow-card"
        >
          <CreditCard size={16} />
          Agregar tarjeta de crédito
        </button>

        {/* Restablecer todo a $0 */}
        {!confirmarReset ? (
          <button
            type="button"
            onClick={() => setConfirmarReset(true)}
            className="ios-press flex items-center justify-center gap-1.5 rounded-ios border border-dashed border-surface-line py-3 text-[13px] font-medium text-ink-faint"
          >
            <RotateCcw size={14} />
            Restablecer todos los saldos a $0
          </button>
        ) : (
          <div className="rounded-ios bg-expense-soft p-3.5">
            <p className="mb-2 text-center text-[12.5px] font-medium text-expense">
              Esto pone en $0 el saldo de todas las cuentas (no borra movimientos). ¿Confirmás?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmarReset(false)}
                className="ios-press flex-1 rounded-ios bg-surface py-2 text-[13px] font-semibold text-ink"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={restablecerTodas}
                className="ios-press flex-1 rounded-ios bg-expense py-2 text-[13px] font-semibold text-white"
              >
                Sí, restablecer
              </button>
            </div>
          </div>
        )}
      </div>
      <TarjetaFormSheet abierto={creandoTarjeta} onCerrar={() => setCreandoTarjeta(false)} />
      <TarjetaOverlay tarjetaId={tarjetaAbierta} onCerrar={() => setTarjetaAbierta(null)} />
    </BottomSheet>
  );
}
