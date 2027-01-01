"use client";

import { useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import {
  billeterasRepo,
  categoriasRepo,
  transaccionesRepo,
  useCollection,
  useMoneda,
  NOMBRE_CATEGORIA_TRANSFERENCIA,
  NOMBRE_CATEGORIA_PRESTAMO,
} from "@/lib/db";
import { MONEDAS_DISPONIBLES } from "@/lib/format";
import { inicioDeMes, sumarGastosDesde, sumarIngresosDesde } from "@/lib/dashboard";
import TransferenciaModal from "./TransferenciaModal";

export default function BalanceResumen() {
  // Una tarjeta no tiene plata para transferir: se paga desde su propia pantalla.
  const billeteras = useCollection(billeterasRepo).filter((b) => !b.tarjeta);
  const categorias = useCollection(categoriasRepo);
  const transacciones = useCollection(transaccionesRepo);
  const [modalAbierto, setModalAbierto] = useState(false);

  const idTransferencia = categorias.find((c) => c.nombre === NOMBRE_CATEGORIA_TRANSFERENCIA)?.id;
  const idPrestamo = categorias.find((c) => c.nombre === NOMBRE_CATEGORIA_PRESTAMO)?.id;
  const idsExcluidos = [idTransferencia, idPrestamo];

  const ingresoMes = sumarIngresosDesde(transacciones, inicioDeMes(), idsExcluidos);
  const gastoMes = sumarGastosDesde(transacciones, inicioDeMes(), idsExcluidos);
  // El balance es la resta entre ingreso y gasto del mes (no la suma de saldos de todas las cuentas).
  const balance = ingresoMes - gastoMes;
  const colorBalance = balance === 0 ? "text-ink" : balance > 0 ? "text-accent" : "text-expense";

  return (
    <section className="rounded-ios-lg bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-[12px] text-ink-faint">Balance</p>
        <button
          type="button"
          onClick={() => setModalAbierto(true)}
          disabled={billeteras.length < 2}
          className={`ios-press flex items-center gap-1.5 rounded-full bg-surface-base px-3 py-1.5 text-[12.5px] font-medium text-ink ${
            billeteras.length < 2 ? "opacity-40" : ""
          }`}
        >
          <ArrowRightLeft size={13} />
          Transferir
        </button>
      </div>

      {/* Balance del mes: ingreso - gasto. Neutro si es 0, verde si es positivo, rojo si es negativo */}
      <MontoAjustable monto={balance} tamanoMaximo={36} className={colorBalance} />

      <div className="mt-3 grid grid-cols-2 border-t border-surface-line pt-3">
        <div className="min-w-0 border-r border-surface-line pr-3">
          <p className="text-[11px] text-ink-faint">Ingreso del mes</p>
          <MontoAjustable monto={ingresoMes} tamanoMaximo={21} className="text-accent" />
        </div>
        <div className="min-w-0 pl-3">
          <p className="text-[11px] text-ink-faint">Gasto del mes</p>
          <MontoAjustable monto={gastoMes} tamanoMaximo={21} className="text-expense" />
        </div>
      </div>

      <TransferenciaModal
        abierto={modalAbierto}
        onCerrar={() => setModalAbierto(false)}
        billeteras={billeteras}
      />
    </section>
  );
}

/**
 * Monto en una sola línea que nunca se corta: usa `tamanoMaximo` y, si el
 * número no entra en el ancho disponible, se achica lo justo. La fuente es
 * monoespaciada (cada carácter mide ~0,62 de su tamaño), así que alcanza con
 * contar caracteres.
 */
function MontoAjustable({
  monto,
  tamanoMaximo,
  className,
}: {
  monto: number;
  tamanoMaximo: number;
  className: string;
}) {
  const moneda = useMoneda();
  const simbolo = MONEDAS_DISPONIBLES.find((m) => m.codigo === moneda)?.simbolo ?? "$";
  const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Math.abs(monto));
  const texto = `${monto < 0 ? "-" : ""}${simbolo}${numero}`;

  return (
    <div style={{ containerType: "inline-size" } as React.CSSProperties}>
      <p
        className={`figure-amount whitespace-nowrap font-bold leading-tight ${className}`}
        style={{ fontSize: `min(${tamanoMaximo}px, calc(100cqw / ${(texto.length * 0.62).toFixed(2)}))` }}
      >
        {texto}
      </p>
    </div>
  );
}
