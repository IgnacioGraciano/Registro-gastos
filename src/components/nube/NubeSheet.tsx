"use client";

import { useEffect, useState } from "react";
import { ChevronRight, CloudOff, CloudUpload, History, Lock, LogOut, Smartphone, WifiOff } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import type { CopiaGuardada } from "@/lib/nube/copias";
import { formatearMomento } from "@/lib/nube/fecha";
import { salir, usarEsteDispositivo, useNube, verCopias, volverA } from "@/lib/nube/sync";
import BotonGoogle, { LogoGoogle } from "./BotonGoogle";
import ElegirUso from "./ElegirUso";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
}

export default function NubeSheet({ abierto, onCerrar }: Props) {
  const [verDias, setVerDias] = useState(false);

  useEffect(() => {
    if (!abierto) setVerDias(false);
  }, [abierto]);

  return (
    <BottomSheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={verDias ? "Volver a un día anterior" : "Copia en la nube"}
      onVolver={verDias ? () => setVerDias(false) : undefined}
    >
      {verDias ? <DiasAnteriores /> : <Principal onVerDias={() => setVerDias(true)} />}
    </BottomSheet>
  );
}

function Principal({ onVerDias }: { onVerDias: () => void }) {
  const { estado, rol, email, ultimaCopia, error } = useNube();
  const [ocupado, setOcupado] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);

  const mensajeError = error && <p className="text-center text-[13px] font-medium text-expense">{error}</p>;

  if (estado === "elegir") {
    return (
      <div className="flex flex-col gap-4">
        {mensajeError}
        <ElegirUso />
      </div>
    );
  }

  if (!rol) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-[13px] leading-snug text-ink-soft">
          Tus datos se guardan solos cada vez que cargás algo. Si perdés o cambiás el celu, los recuperás entrando con
          tu cuenta.
        </p>
        <div className="divide-y divide-surface-line rounded-ios-lg bg-surface shadow-card">
          <Item Icono={Lock} titulo="Sólo entra tu cuenta" detalle="Ningún otro usuario puede abrir tus datos" />
          <Item Icono={WifiOff} titulo="Funciona sin internet" detalle="Se sube cuando vuelve la conexión" />
          <Item
            Icono={Smartphone}
            titulo="Lo que ya cargaste no se toca"
            detalle="Sigue en este dispositivo y además se copia"
          />
        </div>
        {mensajeError}
        <BotonGoogle />
      </div>
    );
  }

  const conProblemas = estado === "error" || estado === "reingresar";
  const titulo =
    estado === "subiendo" || estado === "conectando"
      ? "Guardando…"
      : estado === "sin-conexion"
        ? "Sin internet"
        : estado === "reingresar"
          ? "Se cerró tu sesión"
          : estado === "error"
            ? "No se pudo guardar"
            : rol === "lector"
              ? "Acá sólo se mira"
              : "Todo guardado";
  const detalle =
    (estado === "sin-conexion" ? "Se sigue solo cuando vuelva. " : "") +
    (ultimaCopia ? `Última copia: ${formatearMomento(ultimaCopia)}` : "Todavía no hay copias");

  function cerrarSesion() {
    if (!confirmarSalida) {
      setConfirmarSalida(true);
      return;
    }
    setOcupado(true);
    salir()
      .catch(() => undefined)
      .finally(() => setOcupado(false));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={`flex items-center gap-3 rounded-ios-lg p-3.5 ${conProblemas ? "bg-expense-soft" : "bg-accent-soft"}`}>
        {conProblemas ? (
          <CloudOff size={22} className="shrink-0 text-expense" />
        ) : (
          <CloudUpload size={22} className="shrink-0 text-accent" />
        )}
        <span>
          <span className="block text-[14px] font-semibold text-ink">{titulo}</span>
          <span className="block text-[12px] text-ink-soft">{detalle}</span>
        </span>
      </div>
      {mensajeError}
      {estado === "reingresar" ? (
        <BotonGoogle />
      ) : (
        <>
          <div className="divide-y divide-surface-line overflow-hidden rounded-ios-lg bg-surface shadow-card">
            <div className="flex items-center gap-3 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
                <LogoGoogle />
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium text-ink">Tu cuenta</span>
                <span className="block truncate text-[12px] text-ink-soft">{email ?? "…"}</span>
              </span>
            </div>
            {rol === "principal" ? (
              <button type="button" onClick={onVerDias} className="ios-press flex w-full items-center pr-3.5 text-left">
                <Item Icono={History} titulo="Volver a un día anterior" detalle="Copias de los últimos 30 días con cambios" />
                <ChevronRight size={18} className="text-ink-faint" />
              </button>
            ) : (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  setOcupado(true);
                  usarEsteDispositivo().catch(() => setOcupado(false));
                }}
                className="ios-press flex w-full items-center pr-3.5 text-left disabled:opacity-60"
              >
                <Item
                  Icono={Smartphone}
                  titulo="Pasar a cargar desde acá"
                  detalle="El otro dispositivo deja de guardar copias"
                />
                <ChevronRight size={18} className="text-ink-faint" />
              </button>
            )}
          </div>
          {confirmarSalida && (
            <p className="text-center text-[12.5px] leading-snug text-ink-soft">
              {rol === "lector"
                ? "Se borran los datos de este dispositivo. En la nube quedan igual."
                : "Tus datos quedan en este dispositivo, pero dejan de copiarse."}
            </p>
          )}
          <button
            type="button"
            disabled={ocupado}
            onClick={cerrarSesion}
            className="ios-press flex items-center justify-center gap-2 py-2 text-[13px] font-semibold text-expense disabled:opacity-60"
          >
            <LogOut size={15} /> {confirmarSalida ? "Sí, cerrar sesión" : "Cerrar sesión en este dispositivo"}
          </button>
        </>
      )}
    </div>
  );
}

function DiasAnteriores() {
  const [copias, setCopias] = useState<CopiaGuardada[] | null>(null);
  const [elegida, setElegida] = useState<CopiaGuardada | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    verCopias().then(setCopias, () => setError("No se pudieron buscar las copias. Fijate si tenés internet."));
  }, []);

  if (ocupado) return <p className="py-8 text-center text-[14px] text-ink-soft">Un momento, estoy pasando tus datos…</p>;

  if (elegida) {
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-ios bg-expense-soft p-3.5 text-[13px] leading-snug text-ink">
          La app vuelve a estar como el {formatearMomento(elegida.creada)}. Lo que cargaste después deja de verse, pero
          queda guardado en su propia copia.
        </p>
        <button
          type="button"
          onClick={() => {
            setOcupado(true);
            volverA(elegida.id).catch(() => {
              setOcupado(false);
              setElegida(null);
              setError("No se pudo volver a esa copia. Tus datos quedaron como estaban.");
            });
          }}
          className="ios-press w-full rounded-ios bg-expense py-3.5 text-[15px] font-bold text-white"
        >
          Volver a esa copia
        </button>
        <button
          type="button"
          onClick={() => setElegida(null)}
          className="ios-press w-full py-2 text-[13px] font-semibold text-ink-soft"
        >
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <p className="text-center text-[13px] font-medium text-expense">{error}</p>}
      {!copias && !error && <p className="py-8 text-center text-[13px] text-ink-soft">Buscando copias…</p>}
      {copias && (
        <div className="divide-y divide-surface-line overflow-hidden rounded-ios-lg bg-surface shadow-card">
          {copias.map((copia) => (
            <button
              key={copia.id}
              type="button"
              onClick={() => setElegida(copia)}
              className="ios-press flex w-full items-center justify-between p-3.5 text-[14px] font-medium text-ink"
            >
              {formatearMomento(copia.creada)}
              <ChevronRight size={18} className="text-ink-faint" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Item({ Icono, titulo, detalle }: { Icono: LucideIcon; titulo: string; detalle: string }) {
  return (
    <span className="flex flex-1 items-center gap-3 p-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Icono size={17} />
      </span>
      <span className="flex-1">
        <span className="block text-[14px] font-medium text-ink">{titulo}</span>
        <span className="block text-[12px] text-ink-soft">{detalle}</span>
      </span>
    </span>
  );
}
