"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, CreditCard, Search, X } from "lucide-react";
import {
  billeterasRepo,
  clavePersona as normalizar,
  esTarjeta,
  fechasDeResumen,
  resumenesDeTarjeta,
  transaccionesRepo,
  useCollection,
  useMoneda,
  NOMBRE_CATEGORIA_PRESTAMO,
} from "@/lib/db";
import { finDeMes } from "@/lib/dashboard";
import { compararRecientePrimero } from "@/lib/db/orden";
import { formatDia, formatMonto, hoyISO, mesActual, nombreMes, sumarMeses } from "@/lib/format";
import { obtenerIconoCategoria } from "@/lib/icons";
import { useCategoriasOrdenadas } from "@/lib/useCategoriasOrdenadas";
import ElegirSheet from "@/components/ElegirSheet";
import ListaMovimientos from "@/components/movimientos/ListaMovimientos";
import TarjetaOverlay from "@/components/tarjetas/TarjetaOverlay";

const TODOS = "todos";

export default function MovimientosPage() {
  const moneda = useMoneda();
  const transacciones = useCollection(transaccionesRepo);
  const billeteras = useCollection(billeterasRepo);
  const categorias = useCategoriasOrdenadas();
  const [busqueda, setBusqueda] = useState("");
  const [mes, setMes] = useState<string | null>(null); // null = el actual, aunque cambie el mes con la app abierta
  const [cuentaId, setCuentaId] = useState(TODOS);
  const [categoriaId, setCategoriaId] = useState(TODOS);
  const [eligiendo, setEligiendo] = useState<"mes" | "cuenta" | "categoria" | null>(null);
  const [tarjetaAbierta, setTarjetaAbierta] = useState<string | null>(null);

  const buscado = normalizar(busqueda);
  // Al buscar se mira todo el historial: nadie se acuerda en qué mes fue.
  const mesVisto = buscado ? TODOS : mes ?? mesActual();

  // La plata que le das a alguien y te devuelve se ve en "Me deben", no acá.
  const idPrestamo = categorias.find((c) => c.nombre === NOMBRE_CATEGORIA_PRESTAMO)?.id;
  const visibles = transacciones.filter(
    (t) =>
      t.categoriaId !== idPrestamo &&
      // El pago de un resumen se muestra una sola vez, del lado de la cuenta que paga.
      !(t.resumen && t.tipo === "ingreso")
  );

  const items = visibles
    .filter((t) => {
      if (mesVisto !== TODOS && !t.fecha.startsWith(mesVisto)) return false;
      // Viendo todo, una compra en 12 cuotas no llena la lista con las que faltan.
      if (mesVisto === TODOS && t.compra && t.compra.cuota > 1 && t.fecha > finDeMes()) return false;
      if (cuentaId !== TODOS && t.billeteraId !== cuentaId) return false;
      if (categoriaId !== TODOS && t.categoriaId !== categoriaId) return false;
      if (!buscado) return true;
      const texto = [
        t.descripcion,
        categorias.find((c) => c.id === t.categoriaId)?.nombre ?? "",
        billeteras.find((b) => b.id === t.billeteraId)?.nombre ?? "",
      ].join(" ");
      const cifra = busqueda.replace(/[.$\s]/g, "").replace(",", ".");
      return normalizar(texto).includes(buscado) || (/^\d+/.test(cifra) && String(t.monto).startsWith(cifra));
    })
    .sort(compararRecientePrimero);

  // Los meses que vienen sólo tienen cuotas, y ésas se ven en la pantalla de la tarjeta.
  const meses = [...new Set([mesActual(), ...visibles.map((t) => t.fecha.slice(0, 7))])]
    .filter((m) => m <= mesActual())
    .sort()
    .reverse();
  const hayFiltros = cuentaId !== TODOS || categoriaId !== TODOS;
  const mesAnterior = sumarMeses(mesActual(), -1);
  const ofrecerMesAnterior = !mes && !hayFiltros && meses.includes(mesAnterior);

  const proximos = billeteras.filter(esTarjeta).flatMap((tarjeta) => {
    const resumen = resumenesDeTarjeta(transacciones, tarjeta.id).find((r) => r.pendiente > 0);
    return resumen
      ? [{ tarjeta, resumen, vence: fechasDeResumen(resumen.mes, tarjeta.tarjeta).vencimiento }]
      : [];
  });

  const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const filtros = [
    { id: "mes", activo: false, texto: mesVisto === TODOS ? "Todos los meses" : mayuscula(nombreMes(mesVisto)) },
    {
      id: "cuenta",
      activo: cuentaId !== TODOS,
      texto: billeteras.find((b) => b.id === cuentaId)?.nombre ?? "Cuenta",
    },
    {
      id: "categoria",
      activo: categoriaId !== TODOS,
      texto: categorias.find((c) => c.id === categoriaId)?.nombre ?? "Categoría",
    },
  ] as const;

  return (
    <div className="flex flex-col gap-3 px-5 pb-4 pt-[calc(var(--safe-top)+16px)]">
      <h1 className="font-display text-[22px] font-semibold tracking-tight text-ink">Movimientos</h1>

      <div className="flex items-center gap-2 rounded-ios bg-surface px-3.5 shadow-card">
        <Search size={16} className="shrink-0 text-ink-soft" />
        <input
          type="text"
          enterKeyHint="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o monto"
          aria-label="Buscar movimientos"
          className="min-w-0 flex-1 bg-transparent py-3 text-[16px] text-ink outline-none placeholder:text-[14px] placeholder:text-ink-soft"
        />
        {busqueda && (
          <button type="button" onClick={() => setBusqueda("")} aria-label="Borrar búsqueda" className="p-1 text-ink-soft">
            <X size={16} />
          </button>
        )}
      </div>

      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            disabled={f.id === "mes" && buscado !== ""}
            onClick={() => setEligiendo(f.id)}
            className={`ios-press flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-medium shadow-card ${
              f.activo ? "bg-accent text-white" : f.id === "mes" ? "bg-brand text-white" : "bg-surface text-ink"
            }`}
          >
            {f.texto}
            <ChevronDown size={14} />
          </button>
        ))}
      </div>

      {!buscado &&
        !hayFiltros &&
        proximos.map(({ tarjeta, resumen, vence }) => (
          <button
            key={tarjeta.id}
            type="button"
            onClick={() => setTarjetaAbierta(tarjeta.id)}
            className="ios-press flex items-center gap-3 rounded-ios bg-accent-soft p-3 text-left"
          >
            <CreditCard size={20} className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium text-ink">{tarjeta.nombre}</span>
              <span className={`block text-[12px] ${vence < hoyISO() ? "text-expense" : "text-ink-soft"}`}>
                {vence < hoyISO() ? "Venció" : "Vence"} el {formatDia(vence)}
              </span>
            </span>
            <span className="figure-amount text-[14px] font-semibold text-ink">
              {formatMonto(resumen.pendiente, moneda)}
            </span>
            <ChevronRight size={16} className="shrink-0 text-ink-soft" />
          </button>
        ))}

      {items.length > 0 ? (
        <ListaMovimientos items={items} />
      ) : (
        <div className="rounded-ios-lg bg-surface p-6 text-center shadow-card">
          <p className="text-[14px] text-ink">
            {buscado
              ? `No encontré nada con “${busqueda.trim()}”.`
              : hayFiltros
                ? "No hay movimientos con esos filtros."
                : `Todavía no hay movimientos en ${nombreMes(mesVisto)}.`}
          </p>
          {!buscado && hayFiltros && (
            <button
              type="button"
              onClick={() => {
                setCuentaId(TODOS);
                setCategoriaId(TODOS);
              }}
              className="ios-press mt-2 p-2 text-[13px] font-semibold text-accent"
            >
              Quitar filtros
            </button>
          )}
          {!buscado && ofrecerMesAnterior && (
            <button
              type="button"
              onClick={() => setMes(mesAnterior)}
              className="ios-press mt-2 p-2 text-[13px] font-semibold text-accent"
            >
              Ver {nombreMes(mesAnterior)}
            </button>
          )}
        </div>
      )}

      <ElegirSheet
        abierto={eligiendo === "mes"}
        onCerrar={() => setEligiendo(null)}
        titulo="Mes"
        opciones={[
          { id: TODOS, titulo: "Todos los meses" },
          ...meses.map((m) => ({ id: m, titulo: mayuscula(nombreMes(m)) })),
        ]}
        elegida={mesVisto}
        onElegir={(id) => setMes(id === mesActual() ? null : id)}
      />
      <ElegirSheet
        abierto={eligiendo === "cuenta"}
        onCerrar={() => setEligiendo(null)}
        titulo="Cuenta"
        opciones={[
          { id: TODOS, titulo: "Todas las cuentas" },
          ...billeteras.map((b) => ({ id: b.id, titulo: b.nombre })),
        ]}
        elegida={cuentaId}
        onElegir={setCuentaId}
      />
      <ElegirSheet
        abierto={eligiendo === "categoria"}
        onCerrar={() => setEligiendo(null)}
        titulo="Categoría"
        opciones={[
          { id: TODOS, titulo: "Todas las categorías" },
          ...categorias
            .filter((c) => c.id !== idPrestamo)
            .map((c) => {
              const Icono = obtenerIconoCategoria(c.icono);
              return { id: c.id, titulo: c.nombre, icono: <Icono size={18} /> };
            }),
        ]}
        elegida={categoriaId}
        onElegir={setCategoriaId}
      />
      <TarjetaOverlay tarjetaId={tarjetaAbierta} onCerrar={() => setTarjetaAbierta(null)} />
    </div>
  );
}
