"use client";

import { useEffect, useState } from "react";
import { Calendar, Trash2, Wallet } from "lucide-react";
import {
  billeterasRepo,
  categoriasRepo,
  actualizarPerdida,
  actualizarTransferencia,
  eliminarMovimiento,
  esTransferencia,
  transaccionesRepo,
  useCollection,
  type Transaccion,
} from "@/lib/db";
import { ayerISO, hoyISO, numeroARaw, rawANumero } from "@/lib/format";
import { useCategoriasOrdenadas } from "@/lib/useCategoriasOrdenadas";
import { categoriaAplicaA, esCategoriaElegible } from "@/lib/categoria-filtros";
import { obtenerIconoCategoria } from "@/lib/icons";
import BottomSheet from "@/components/BottomSheet";
import Confirmacion from "@/components/Confirmacion";
import CampoMonto from "@/components/CampoMonto";

interface Props {
  transaccion: Transaccion | null;
  onCerrar: () => void;
}

type OpcionFecha = "hoy" | "ayer" | "otra";

export default function EditarMovimientoSheet({ transaccion, onCerrar }: Props) {
  const billeteras = useCollection(billeterasRepo);
  const categorias = useCategoriasOrdenadas();

  const [tipo, setTipo] = useState<"gasto" | "ingreso">("gasto");
  const [montoStr, setMontoStr] = useState("");
  const [billeteraId, setBilleteraId] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [opcionFecha, setOpcionFecha] = useState<OpcionFecha>("hoy");
  const [fechaOtra, setFechaOtra] = useState(hoyISO());
  const [error, setError] = useState<string | null>(null);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  // Cada vez que se abre con un movimiento distinto, precarga sus datos.
  useEffect(() => {
    if (!transaccion) return;
    setTipo(transaccion.tipo);
    setMontoStr(numeroARaw(transaccion.monto));
    setBilleteraId(transaccion.billeteraId);
    setCategoriaId(transaccion.categoriaId);
    setDescripcion(transaccion.descripcion);
    setError(null);
    setConfirmarEliminar(false);

    if (transaccion.fecha === hoyISO()) {
      setOpcionFecha("hoy");
    } else if (transaccion.fecha === ayerISO()) {
      setOpcionFecha("ayer");
    } else {
      setOpcionFecha("otra");
      setFechaOtra(transaccion.fecha);
    }
  }, [transaccion]);

  if (!transaccion) return null;

  // Las dos patas de una transferencia se editan/borran siempre juntas.
  const esTransf = esTransferencia(transaccion);
  // Lo mismo una deuda de "Me deben" pasada a gasto.
  const esPerdida = transaccion.perdidaId !== undefined;
  const soloMontoYFecha = esTransf || esPerdida;

  const categoriasDisponibles = categorias.filter(
    (c) => esCategoriaElegible(c) && categoriaAplicaA(c, tipo)
  );

  const monto = rawANumero(montoStr);
  const fechaFinal = opcionFecha === "hoy" ? hoyISO() : opcionFecha === "ayer" ? ayerISO() : fechaOtra;
  const puedeGuardar = Number.isFinite(monto) && monto > 0 && billeteraId !== null && categoriaId !== null;

  function cambiarTipo(nuevoTipo: "gasto" | "ingreso") {
    setTipo(nuevoTipo);
    setCategoriaId((actual) => {
      if (!actual) return actual;
      const categoriaActual = categorias.find((c) => c.id === actual);
      if (categoriaActual && categoriaAplicaA(categoriaActual, nuevoTipo)) return actual;
      return null;
    });
  }

  function guardar() {
    if (!transaccion || !billeteraId || !categoriaId) return;
    try {
      if (esTransf) {
        actualizarTransferencia(transaccion.id, { monto, fecha: fechaFinal });
        onCerrar();
        return;
      }
      if (esPerdida) {
        actualizarPerdida(transaccion.id, { monto, fecha: fechaFinal });
        onCerrar();
        return;
      }
      transaccionesRepo.actualizar(transaccion.id, {
        tipo,
        monto,
        billeteraId,
        categoriaId,
        descripcion: descripcion.trim(),
        fecha: fechaFinal,
      });
      onCerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el movimiento.");
    }
  }

  function eliminar() {
    if (!transaccion) return;
    try {
      eliminarMovimiento(transaccion.id);
      onCerrar();
    } catch (err) {
      setConfirmarEliminar(false);
      setError(err instanceof Error ? err.message : "No se pudo eliminar el movimiento.");
    }
  }

  return (
    <BottomSheet
      abierto={transaccion !== null}
      onCerrar={onCerrar}
      titulo={esTransf ? "Editar transferencia" : "Editar movimiento"}
      footer={
        confirmarEliminar ? (
          <Confirmacion
            texto={
              esTransf
                ? "¿Eliminar la transferencia? Se borra de las dos cuentas."
                : "¿Eliminar este movimiento? No se puede deshacer."
            }
            accion="Sí, eliminar"
            onCancelar={() => setConfirmarEliminar(false)}
            onConfirmar={eliminar}
          />
        ) : (
        <>
          <button
            type="button"
            onClick={guardar}
            disabled={!puedeGuardar}
            className={`ios-press w-full rounded-ios py-3.5 text-[15px] font-bold text-white ${
              puedeGuardar ? "bg-brand" : "bg-brand/25"
            }`}
          >
            Guardar cambios
          </button>
          <button
            type="button"
            onClick={() => setConfirmarEliminar(true)}
            className="ios-press mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-ios py-2 text-[13px] font-semibold text-expense"
          >
            <Trash2 size={14} />
            {esTransf ? "Eliminar transferencia" : "Eliminar movimiento"}
          </button>
        </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {!soloMontoYFecha && (
          <>
        {/* Toggle Gasto / Ingreso */}
        <div className="relative grid grid-cols-2 rounded-full bg-surface-line p-1">
          <div
            className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-surface shadow-card transition-transform duration-300 ease-ios ${
              tipo === "ingreso" ? "translate-x-[calc(100%+4px)]" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => cambiarTipo("gasto")}
            className={`ios-press relative z-10 rounded-full py-2 text-[14px] font-semibold transition-colors duration-200 ${
              tipo === "gasto" ? "text-expense" : "text-ink-faint"
            }`}
          >
            Gasto
          </button>
          <button
            type="button"
            onClick={() => cambiarTipo("ingreso")}
            className={`ios-press relative z-10 rounded-full py-2 text-[14px] font-semibold transition-colors duration-200 ${
              tipo === "ingreso" ? "text-accent" : "text-ink-faint"
            }`}
          >
            Ingreso
          </button>
        </div>
          </>
        )}

        {/* Monto */}
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Monto</p>
          <CampoMonto
            raw={montoStr}
            onCambio={setMontoStr}
            etiqueta="Monto"
            className={`figure-amount w-full rounded-ios bg-surface p-3.5 text-center text-[22px] font-semibold shadow-card outline-none ${
              esTransf ? "text-ink" : tipo === "gasto" ? "text-expense" : "text-accent"
            }`}
          />
        </div>

        {!soloMontoYFecha && (
          <>
        {/* Billetera */}
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Billetera</p>
          <div className="flex flex-wrap gap-2">
            {billeteras.map((b) => {
              const activa = billeteraId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBilleteraId(b.id)}
                  className={`ios-press flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium shadow-card ${
                    activa ? "bg-brand text-white" : "bg-surface text-ink"
                  }`}
                >
                  <Wallet size={14} />
                  {b.nombre}
                </button>
              );
            })}
          </div>
        </div>
          </>
        )}

        {!soloMontoYFecha && (
          <>
        {/* Categoría */}
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Categoría</p>
          <div className="grid grid-cols-3 gap-2">
            {categoriasDisponibles.map((c) => {
              const Icono = obtenerIconoCategoria(c.icono);
              const activa = categoriaId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoriaId(c.id)}
                  className={`ios-press flex flex-col items-center gap-1.5 rounded-ios p-3 shadow-card ${
                    activa ? "bg-accent text-white" : "bg-surface text-ink-soft"
                  }`}
                >
                  <Icono size={18} />
                  <span className="text-[10.5px] font-medium leading-tight">{c.nombre}</span>
                </button>
              );
            })}
          </div>
        </div>
          </>
        )}

        {/* Fecha */}
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Fecha</p>
          <div className="flex gap-2">
            {(["hoy", "ayer", "otra"] as const).map((opcion) => {
              const activa = opcionFecha === opcion;
              return (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => setOpcionFecha(opcion)}
                  className={`ios-press flex-1 rounded-ios py-2.5 text-[13px] font-semibold shadow-card ${
                    activa ? "bg-brand text-white" : "bg-surface text-ink-soft"
                  }`}
                >
                  {opcion === "otra" ? "Otra" : opcion === "hoy" ? "Hoy" : "Ayer"}
                </button>
              );
            })}
          </div>
          {opcionFecha === "otra" && (
            <div className="mt-2 flex items-center gap-2 rounded-ios bg-surface p-3 shadow-card">
              <Calendar size={16} className="shrink-0 text-ink-soft" />
              <input
                type="date"
                value={fechaOtra}
                max={hoyISO()}
                onChange={(e) => setFechaOtra(e.target.value)}
                className="w-full bg-transparent text-[14px] text-ink outline-none"
              />
            </div>
          )}
        </div>

        {!soloMontoYFecha && (
          <>
        {/* Descripción */}
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Descripción</p>
          <input
            type="text"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            maxLength={60}
            placeholder="Opcional"
            className="w-full rounded-ios bg-surface p-3 text-[14px] text-ink shadow-card outline-none placeholder:text-ink-faint"
          />
        </div>
          </>
        )}

        {esTransf && (
          <p className="text-center text-[12px] leading-snug text-ink-faint">
            Es una transferencia entre cuentas: el cambio de monto o fecha se aplica a las dos
            cuentas a la vez. Para cambiar las cuentas, eliminala y hacela de nuevo.
          </p>
        )}

        {esPerdida && (
          <p className="text-center text-[12px] leading-snug text-ink-faint">
            Es plata que {transaccion.persona} no te devolvió. Si la eliminás o bajás el monto, te
            la vuelve a deber.
          </p>
        )}

        {error && <p className="text-center text-[12.5px] font-medium text-expense">{error}</p>}
      </div>
    </BottomSheet>
  );
}
