"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, Pencil } from "lucide-react";
import {
  billeterasRepo,
  esTarjeta,
  fechasDeResumen,
  resumenesDeTarjeta,
  transaccionesRepo,
  useCollection,
  useMoneda,
  type Transaccion,
} from "@/lib/db";
import { formatDia, formatMonto, hoyISO, mesActual, nombreMes, sumarMeses } from "@/lib/format";
import { useCategoriasOrdenadas } from "@/lib/useCategoriasOrdenadas";
import EditarMovimientoSheet from "@/components/dashboard/EditarMovimientoSheet";
import MovimientoRow from "@/components/dashboard/MovimientoRow";
import PagarResumenSheet from "./PagarResumenSheet";
import TarjetaFormSheet from "./TarjetaFormSheet";

const ALTO_BARRAS = 72; // px

/** Pantalla de una tarjeta: el resumen que toca pagar y lo comprometido en los meses que vienen. */
export default function TarjetaOverlay({
  tarjetaId,
  onCerrar,
}: {
  /** null = cerrada. */
  tarjetaId: string | null;
  onCerrar: () => void;
}) {
  const moneda = useMoneda();
  const billeteras = useCollection(billeterasRepo);
  const transacciones = useCollection(transaccionesRepo);
  const categorias = useCategoriasOrdenadas();
  const [mesElegido, setMesElegido] = useState<string | null>(null);
  const [pagando, setPagando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [enEdicion, setEnEdicion] = useState<Transaccion | null>(null);
  const [portalRoot, setPortalRoot] = useState<Element | null>(null);

  useEffect(() => setPortalRoot(document.getElementById("app-overlays")), []);
  useEffect(() => {
    setMesElegido(null);
    setPagando(false);
  }, [tarjetaId]);

  const tarjeta = billeteras.find((b) => b.id === tarjetaId);
  if (!esTarjeta(tarjeta) || !portalRoot) return null;

  const resumenes = resumenesDeTarjeta(transacciones, tarjeta.id);
  const conDeuda = resumenes.filter((r) => r.pendiente > 0);
  // Por defecto, lo primero que hay que pagar; si no se debe nada, el último resumen.
  const actual =
    resumenes.find((r) => r.mes === mesElegido) ?? conDeuda[0] ?? resumenes[resumenes.length - 1];
  const fechas = actual && fechasDeResumen(actual.mes, tarjeta.tarjeta);
  const hoy = hoyISO();

  // Barras corridas desde el primer resumen impago, aunque algún mes del medio esté en cero.
  const barras: { mes: string; pendiente: number }[] = [];
  if (conDeuda.length > 0) {
    const ultimo = conDeuda[conDeuda.length - 1].mes;
    const desde = conDeuda[0].mes;
    for (let mes = desde; mes <= ultimo; mes = sumarMeses(mes, 1)) {
      barras.push({ mes, pendiente: conDeuda.find((r) => r.mes === mes)?.pendiente ?? 0 });
    }
  }
  const maximo = Math.max(1, ...barras.map((b) => b.pendiente));

  return createPortal(
    <div className="pointer-events-auto absolute inset-0 z-[100] flex flex-col bg-surface-base">
      <header className="flex shrink-0 items-center gap-3 border-b border-surface-line px-5 pb-3 pt-[calc(var(--safe-top)+14px)]">
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Volver"
          className="ios-press flex h-8 w-8 items-center justify-center rounded-full bg-surface shadow-card"
        >
          <ChevronLeft size={18} className="text-ink" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[17px] font-bold text-ink">{tarjeta.nombre}</h1>
        <button
          type="button"
          onClick={() => setEditando(true)}
          aria-label="Editar tarjeta"
          className="ios-press flex h-8 w-8 items-center justify-center rounded-full bg-surface text-ink-soft shadow-card"
        >
          <Pencil size={14} />
        </button>
      </header>

      <div className="no-scrollbar scroll-contenido flex-1 overflow-y-auto px-5 pb-[calc(var(--safe-bottom)+24px)] pt-4">
        {!actual || !fechas ? (
          <div className="rounded-ios-lg bg-surface p-6 text-center shadow-card">
            <p className="text-[14px] font-medium text-ink">Todavía no cargaste compras</p>
            <p className="mt-1 text-[13px] leading-snug text-ink-soft">
              En Nueva carga, elegí {tarjeta.nombre} como cuenta y la cantidad de cuotas.
            </p>
          </div>
        ) : (
          <>
            <section className="rounded-ios-lg bg-surface p-4 shadow-card">
              <p className="text-[12.5px] text-ink-soft">Resumen de {nombreMes(actual.mes)}</p>
              <p className="figure-amount text-[34px] font-bold leading-tight text-ink">
                {formatMonto(actual.pendiente > 0 ? actual.pendiente : actual.total, moneda)}
              </p>
              <p
                className={`mt-1 text-[12.5px] ${
                  actual.pendiente > 0 && fechas.vencimiento < hoy ? "text-expense" : "text-ink-soft"
                }`}
              >
                {actual.pendiente <= 0
                  ? "Ya está pagado."
                  : `${fechas.cierre < hoy ? "Cerró" : "Cierra"} el ${formatDia(fechas.cierre)}. ${
                      fechas.vencimiento < hoy ? "Venció" : "Vence"
                    } el ${formatDia(fechas.vencimiento)}.`}
              </p>
              {actual.pagado > 0 && actual.pendiente > 0 && (
                <p className="mt-1 text-[12.5px] text-ink-soft">
                  Ya pagaste {formatMonto(actual.pagado, moneda)} de {formatMonto(actual.total, moneda)}.
                </p>
              )}
              {actual.pendiente > 0 && (
                <button
                  type="button"
                  onClick={() => setPagando(true)}
                  className="ios-press mt-3 w-full rounded-ios bg-accent py-3 text-[14px] font-bold text-white"
                >
                  Pagar resumen
                </button>
              )}
            </section>

            {barras.length > 1 && (
              <section className="mt-5">
                <h2 className="mb-2 px-0.5 text-[14px] font-semibold text-ink">
                  Lo que ya tenés comprometido
                </h2>
                <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-ios-lg bg-surface p-3 shadow-card">
                  {barras.map((b) => (
                    <button
                      key={b.mes}
                      type="button"
                      onClick={() => setMesElegido(b.mes)}
                      disabled={b.pendiente === 0}
                      aria-pressed={b.mes === actual.mes}
                      aria-label={`${nombreMes(b.mes)}: ${formatMonto(b.pendiente, moneda)}`}
                      className="ios-press flex min-w-[50px] flex-1 flex-col items-center justify-end"
                    >
                      <span className="text-[10.5px] text-ink-soft">{montoCorto(b.pendiente)}</span>
                      <span
                        className={`my-1 w-full max-w-[44px] rounded-[7px] bg-accent ${
                          b.mes === actual.mes ? "" : "opacity-40"
                        }`}
                        style={{ height: Math.max(3, (b.pendiente / maximo) * ALTO_BARRAS) }}
                      />
                      <span
                        className={`text-[11px] ${b.mes === actual.mes ? "font-semibold text-ink" : "text-ink-soft"}`}
                      >
                        {nombreMes(b.mes).slice(0, 3)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {actual.cuotas.length > 0 && (
              <section className="mt-5">
                <h2 className="mb-2 px-0.5 text-[14px] font-semibold text-ink">
                  {actual.mes === mesActual() ? "En el resumen de este mes" : `En el resumen de ${nombreMes(actual.mes)}`}
                </h2>
                <div className="divide-y divide-surface-line overflow-hidden rounded-ios-lg bg-surface shadow-card">
                  {[...actual.cuotas]
                    .sort((a, b) => b.compra!.fecha.localeCompare(a.compra!.fecha))
                    .map((t) => (
                      <MovimientoRow
                        key={t.id}
                        transaccion={t}
                        billetera={tarjeta}
                        categoria={categorias.find((c) => c.id === t.categoriaId)}
                        ocultarCuenta
                        onEditar={() => setEnEdicion(t)}
                      />
                    ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <PagarResumenSheet
        tarjetaId={tarjeta.id}
        resumen={pagando && actual ? actual : null}
        onCerrar={() => setPagando(false)}
      />
      <TarjetaFormSheet abierto={editando} onCerrar={() => setEditando(false)} tarjeta={tarjeta} />
      <EditarMovimientoSheet transaccion={enEdicion} onCerrar={() => setEnEdicion(null)} />
    </div>,
    portalRoot
  );
}

/** "$260 mil", "$1,2 M": para que entre arriba de una barra angosta. */
function montoCorto(monto: number): string {
  if (monto === 0) return "";
  const n = (v: number, d: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: d }).format(v);
  if (monto >= 1_000_000) return `${n(monto / 1_000_000, 1)} M`;
  if (monto >= 1000) return `${n(monto / 1000, 0)} mil`;
  return n(monto, 0);
}
