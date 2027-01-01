"use client";

import { useState } from "react";
import {
  billeterasRepo,
  categoriasRepo,
  eliminarMovimiento,
  useCollection,
  useMoneda,
  NOMBRE_CATEGORIA_TRANSFERENCIA,
  type Transaccion,
} from "@/lib/db";
import { formatMonto, formatTituloDia } from "@/lib/format";
import Confirmacion from "@/components/Confirmacion";
import EditarMovimientoSheet, { preguntaEliminar } from "@/components/dashboard/EditarMovimientoSheet";
import MovimientoRow from "@/components/dashboard/MovimientoRow";

/** Movimientos agrupados por día, con el total de cada uno. Espera `items` ya ordenados. */
export default function ListaMovimientos({ items }: { items: Transaccion[] }) {
  const moneda = useMoneda();
  const billeteras = useCollection(billeterasRepo);
  const categorias = useCollection(categoriasRepo);
  const [enEdicion, setEnEdicion] = useState<Transaccion | null>(null);
  const [confirmarId, setConfirmarId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const idTransferencia = categorias.find((c) => c.nombre === NOMBRE_CATEGORIA_TRANSFERENCIA)?.id;
  const dias: { fecha: string; items: Transaccion[]; total: number }[] = [];
  for (const t of items) {
    let dia = dias[dias.length - 1];
    if (dia?.fecha !== t.fecha) dias.push((dia = { fecha: t.fecha, items: [], total: 0 }));
    dia.items.push(t);
    // Pasar plata entre cuentas propias no suma ni resta.
    if (t.categoriaId !== idTransferencia) dia.total += t.tipo === "ingreso" ? t.monto : -t.monto;
  }

  function eliminar(id: string) {
    try {
      eliminarMovimiento(id);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el movimiento.");
    }
    setConfirmarId(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <p className="text-center text-[12.5px] font-medium text-expense">{error}</p>}
      {dias.map((dia) => (
        <section key={dia.fecha}>
          <div className="mb-1.5 flex items-baseline justify-between px-1 text-[12.5px] font-semibold text-ink-soft">
            <h2>{formatTituloDia(dia.fecha)}</h2>
            {dia.total !== 0 && (
              <span className="figure-amount">
                {dia.total > 0 ? "+" : "−"}
                {formatMonto(Math.abs(dia.total), moneda)}
              </span>
            )}
          </div>
          <div className="divide-y divide-surface-line overflow-hidden rounded-ios-lg bg-surface shadow-card">
            {dia.items.map((t) => (
              <div key={t.id}>
                <MovimientoRow
                  transaccion={t}
                  billetera={billeteras.find((b) => b.id === t.billeteraId)}
                  categoria={categorias.find((c) => c.id === t.categoriaId)}
                  onEliminar={() => setConfirmarId(t.id)}
                  onEditar={() => setEnEdicion(t)}
                />
                {confirmarId === t.id && (
                  <Confirmacion
                    texto={preguntaEliminar(t)}
                    accion="Sí, eliminar"
                    onCancelar={() => setConfirmarId(null)}
                    onConfirmar={() => eliminar(t.id)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
      <p className="px-1 text-center text-[12px] text-ink-soft">
        Tocá un movimiento para editarlo. Deslizá hacia la izquierda para eliminarlo.
      </p>
      <EditarMovimientoSheet transaccion={enEdicion} onCerrar={() => setEnEdicion(null)} />
    </div>
  );
}
