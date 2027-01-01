"use client";

import { Trash2 } from "lucide-react";
import { esTransferencia, useMoneda, type Billetera, type Categoria, type Transaccion } from "@/lib/db";
import { obtenerColorCategoria } from "@/lib/categoria-filtros";
import { formatDia, formatMonto } from "@/lib/format";
import { obtenerIconoCategoria } from "@/lib/icons";
import { useCategoriasOrdenadas } from "@/lib/useCategoriasOrdenadas";

interface Props {
  transaccion: Transaccion;
  billetera: Billetera | undefined;
  categoria: Categoria | undefined;
  /** Para la pantalla de una cuenta, donde repetir su nombre no agrega nada. */
  ocultarCuenta?: boolean;
  /** Si no se pasa, la fila no se puede deslizar para eliminar. */
  onEliminar?: () => void;
  onEditar: () => void;
}

const ANCHO_ACCION = 76; // px

/**
 * Fila de una lista de movimientos (va adentro de una tarjeta que las agrupa).
 * Igual patrón que SuscripcionRow: scroll-snap nativo, deslizar a la
 * IZQUIERDA revela la acción de eliminar a la derecha. Tocar el contenido
 * (sin deslizar) abre la edición del movimiento.
 */
export default function MovimientoRow({ transaccion, billetera, categoria, ocultarCuenta, onEliminar, onEditar }: Props) {
  const moneda = useMoneda();
  const categorias = useCategoriasOrdenadas();
  const Icono = obtenerIconoCategoria(categoria?.icono ?? "Tag");
  const color = categoria ? obtenerColorCategoria(categoria, categorias) : "#8FA3C4";
  const esIngreso = transaccion.tipo === "ingreso";
  const transferencia = esTransferencia(transaccion);
  const titulo = transaccion.descripcion.trim() || categoria?.nombre || "Movimiento";
  const { compra } = transaccion;

  const detalle = [
    !ocultarCuenta && (billetera?.nombre ?? "Sin cuenta"),
    compra && (compra.cuotas > 1 ? `Cuota ${compra.cuota} de ${compra.cuotas}` : "1 pago"),
    compra && `compra del ${formatDia(compra.fecha)}`,
    transaccion.descripcion.trim() && !transferencia && categoria?.nombre,
  ].filter(Boolean);

  return (
    <div
      className="no-scrollbar overflow-x-auto"
      style={{ scrollSnapType: "x mandatory", containerType: "inline-size" } as React.CSSProperties}
    >
      <div className="flex w-max">
        {/* Contenido: tocar abre edición */}
        <button
          type="button"
          onClick={onEditar}
          className="flex shrink-0 items-center gap-3 p-3 text-left"
          style={{ width: "100cqw", scrollSnapAlign: "start" } as React.CSSProperties}
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: `${color}33` }}
          >
            <Icono size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium text-ink">{titulo}</span>
            <span className="block truncate text-[12px] text-ink-soft">{detalle.join(" · ")}</span>
          </span>
          <span
            className={`figure-amount shrink-0 text-[14px] font-semibold ${
              transferencia ? "text-ink-soft" : esIngreso ? "text-accent" : "text-ink"
            }`}
          >
            {esIngreso ? "+" : "−"}
            {formatMonto(transaccion.monto, moneda)}
          </span>
        </button>

        {/* Acción de eliminar: oculta a la derecha, se revela deslizando a la izquierda */}
        {onEliminar && (
          <button
            type="button"
            onClick={onEliminar}
            aria-label={`Eliminar movimiento ${titulo}`}
            className="flex shrink-0 items-center justify-center bg-expense text-white"
            style={{ width: `${ANCHO_ACCION}px`, scrollSnapAlign: "end" } as React.CSSProperties}
          >
            <Trash2 size={20} />
          </button>
        )}
      </div>
    </div>
  );
}
