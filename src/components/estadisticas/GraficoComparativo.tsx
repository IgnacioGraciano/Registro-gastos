"use client";

import { useEffect, useRef, useState } from "react";
import type { Categoria, Transaccion } from "@/lib/db";
import { agruparPorCategoria, finDeMes, rangoDePeriodo, type CategoriasExcluidas, type ResumenPeriodo } from "@/lib/dashboard";
import { formatMonto, type Moneda } from "@/lib/format";
import { obtenerIconoCategoria } from "@/lib/icons";
import { obtenerColorCategoria } from "@/lib/categoria-filtros";
import HistorialCompletoOverlay from "@/components/dashboard/HistorialCompletoOverlay";

interface Props {
  periodos: ResumenPeriodo[];
  moneda: Moneda;
  transacciones: Transaccion[];
  categorias: Categoria[];
  idsExcluidos: CategoriasExcluidas;
}

const ALTURA_GRAFICO = 120; // px

export default function GraficoComparativo({
  periodos,
  moneda,
  transacciones,
  categorias,
  idsExcluidos,
}: Props) {
  // null = el último. No se guarda su posición porque al abrir la app los datos llegan después.
  const [elegido, setElegido] = useState<number | null>(null);
  const seleccionado = elegido ?? periodos.length - 1;
  const [tipoDetalle, setTipoDetalle] = useState<"gasto" | "ingreso">("gasto");
  const [historialCategoria, setHistorialCategoria] = useState<{ id: string; nombre: string } | null>(null);

  // Con muchos períodos el gráfico scrollea: arranca mostrando los más recientes
  // (a la derecha), que es donde está el período seleccionado por defecto.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [periodos.length]);

  const maxValor = Math.max(1, ...periodos.flatMap((p) => [p.ingreso, p.gasto]));
  const actual = periodos[seleccionado] ?? periodos[periodos.length - 1];

  const { desde, hasta: finDelPeriodo } = actual
    ? rangoDePeriodo(actual.clave)
    : { desde: "", hasta: "" };
  // En la vista anual, las cuotas de los meses que vienen todavía no cuentan.
  const hasta = finDelPeriodo < finDeMes() ? finDelPeriodo : finDeMes();
  const distribucion = actual
    ? agruparPorCategoria(transacciones, categorias, desde, tipoDetalle, idsExcluidos, hasta)
    : [];

  // Cuántos meses mostrar visibles al mismo tiempo antes de que el resto quede scrolleable
  const VISIBLE = 6;
  const necesitaScroll = periodos.length > VISIBLE;

  return (
    <div>
      {/* Barras — con scroll horizontal si hay más de 6 períodos */}
      <div
        ref={scrollRef}
        className="no-scrollbar overflow-x-auto"
        style={{ scrollSnapType: necesitaScroll ? "x mandatory" : undefined } as React.CSSProperties}
      >
        <div
          className="flex items-end gap-1.5"
          style={{
            height: ALTURA_GRAFICO,
            minWidth: necesitaScroll ? `${periodos.length * 44}px` : undefined,
          }}
        >
          {periodos.map((p, i) => {
            const alturaIngreso = (p.ingreso / maxValor) * ALTURA_GRAFICO;
            const alturaGasto = (p.gasto / maxValor) * ALTURA_GRAFICO;
            const activo = i === seleccionado;
            return (
              <button
                key={p.clave}
                type="button"
                onClick={() => setElegido(i)}
                className="ios-press flex h-full flex-col items-center justify-end gap-1"
                style={{
                  width: necesitaScroll ? "40px" : undefined,
                  flex: necesitaScroll ? "0 0 40px" : "1",
                  scrollSnapAlign: necesitaScroll ? "start" : undefined,
                } as React.CSSProperties}
              >
                <div className="flex h-full items-end gap-[3px]">
                  <div
                    className={`w-[7px] rounded-t-full transition-opacity ${
                      activo ? "bg-accent opacity-100" : "bg-accent opacity-40"
                    }`}
                    style={{ height: Math.max(alturaIngreso, 2) }}
                  />
                  <div
                    className={`w-[7px] rounded-t-full transition-opacity ${
                      activo ? "bg-expense opacity-100" : "bg-expense opacity-40"
                    }`}
                    style={{ height: Math.max(alturaGasto, 2) }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Etiquetas de período */}
        <div
          className="mt-1 flex gap-1.5"
          style={{ minWidth: necesitaScroll ? `${periodos.length * 44}px` : undefined }}
        >
          {periodos.map((p, i) => (
            <p
              key={p.clave}
              className={`text-center text-[10px] capitalize ${
                i === seleccionado ? "font-semibold text-ink" : "text-ink-faint"
              }`}
              style={{
                width: necesitaScroll ? "40px" : undefined,
                flex: necesitaScroll ? "0 0 40px" : "1",
              } as React.CSSProperties}
            >
              {p.etiqueta.split(" ")[0]}
            </p>
          ))}
        </div>
      </div>

      {/* Detalle del período elegido: totales */}
      {actual && (
        <div className="mt-3 flex items-center justify-between rounded-ios bg-surface-base p-3">
          <div>
            <p className="text-[11px] text-ink-faint">Ingreso</p>
            <p className="figure-amount text-[14px] font-semibold text-accent">
              {formatMonto(actual.ingreso, moneda)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-faint">Gasto</p>
            <p className="figure-amount text-[14px] font-semibold text-expense">
              {formatMonto(actual.gasto, moneda)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-ink-faint">Balance</p>
            <p
              className={`figure-amount text-[14px] font-semibold ${
                actual.balance === 0
                  ? "text-ink"
                  : actual.balance > 0
                    ? "text-balance-positive"
                    : "text-balance-negative"
              }`}
            >
              {actual.balance < 0 ? "-" : ""}
              {formatMonto(Math.abs(actual.balance), moneda)}
            </p>
          </div>
        </div>
      )}

      {/* Detalle del período elegido: desglose por categoría */}
      {actual && (
        <div className="mt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-semibold text-ink-faint">
              {tipoDetalle === "gasto" ? "Gastos" : "Ingresos"} de {actual.etiqueta}
            </p>
            <div className="relative flex rounded-full bg-surface-base p-0.5">
              <div
                className={`absolute inset-y-0.5 left-0.5 w-[34px] rounded-full bg-surface-line transition-transform duration-200 ease-ios ${
                  tipoDetalle === "ingreso" ? "translate-x-[34px]" : "translate-x-0"
                }`}
              />
              <button
                type="button"
                onClick={() => setTipoDetalle("gasto")}
                className={`ios-press relative z-10 w-[34px] py-1 text-[10.5px] font-semibold ${
                  tipoDetalle === "gasto" ? "text-ink" : "text-ink-faint"
                }`}
              >
                Gasto
              </button>
              <button
                type="button"
                onClick={() => setTipoDetalle("ingreso")}
                className={`ios-press relative z-10 w-[34px] py-1 text-[10.5px] font-semibold ${
                  tipoDetalle === "ingreso" ? "text-accent" : "text-ink-faint"
                }`}
              >
                Ing.
              </button>
            </div>
          </div>

          {distribucion.length === 0 ? (
            <p className="py-3 text-center text-[12.5px] text-ink-faint">
              Sin {tipoDetalle === "gasto" ? "gastos" : "ingresos"} en este período.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {distribucion.map((d) => {
                const Icono = obtenerIconoCategoria(d.categoria.icono);
                const color = obtenerColorCategoria(d.categoria, categorias);
                return (
                  <button
                    key={d.categoria.id}
                    type="button"
                    onClick={() => setHistorialCategoria({ id: d.categoria.id, nombre: d.categoria.nombre })}
                    className="ios-press flex items-center gap-2.5 rounded-ios p-1.5 text-left"
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: `${color}33`, color }}
                    >
                      <Icono size={13} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-ink">
                      {d.categoria.nombre}
                    </span>
                    <span className="shrink-0 text-[11px] font-medium text-ink-faint">
                      {d.porcentaje.toFixed(0)}%
                    </span>
                    <span className="figure-amount shrink-0 text-[13px] font-semibold text-ink">
                      {formatMonto(d.monto, moneda)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Historial filtrado por categoría del período seleccionado */}
      {actual && (
        <HistorialCompletoOverlay
          abierto={historialCategoria !== null}
          onCerrar={() => setHistorialCategoria(null)}
          categoriaId={historialCategoria?.id}
          tituloFiltro={historialCategoria ? `${historialCategoria.nombre} · ${actual.etiqueta}` : undefined}
          desdeHasta={{ desde, hasta }}
        />
      )}
    </div>
  );
}
