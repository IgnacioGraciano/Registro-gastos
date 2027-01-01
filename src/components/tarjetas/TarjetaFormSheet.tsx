"use client";

import { useEffect, useState } from "react";
import { billeterasRepo, type Billetera } from "@/lib/db";
import BottomSheet from "@/components/BottomSheet";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Si se pasa, se edita; si no, se crea una nueva. */
  tarjeta?: Billetera;
  onGuardada?: (id: string) => void;
}

const soloDia = (texto: string) => texto.replace(/\D/g, "").slice(0, 2);

export default function TarjetaFormSheet({ abierto, onCerrar, tarjeta, onGuardada }: Props) {
  const [nombre, setNombre] = useState("");
  const [cierre, setCierre] = useState("");
  const [vencimiento, setVencimiento] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setNombre(tarjeta?.nombre ?? "");
    setCierre(tarjeta?.tarjeta ? String(tarjeta.tarjeta.cierre) : "");
    setVencimiento(tarjeta?.tarjeta ? String(tarjeta.tarjeta.vencimiento) : "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, tarjeta?.id]);

  const completo = nombre.trim() !== "" && cierre !== "" && vencimiento !== "";

  function guardar() {
    try {
      const dias = { cierre: Number(cierre), vencimiento: Number(vencimiento) };
      const guardada = tarjeta
        ? billeterasRepo.actualizarTarjeta(tarjeta.id, nombre, dias)
        : billeterasRepo.crearTarjeta(nombre, dias);
      onCerrar();
      if (guardada) onGuardada?.(guardada.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la tarjeta.");
    }
  }

  const campo =
    "w-full rounded-ios bg-surface p-3 text-[15px] text-ink shadow-card outline-none placeholder:text-ink-faint";

  return (
    <BottomSheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={tarjeta ? "Editar tarjeta" : "Nueva tarjeta de crédito"}
      footer={
        <>
          {error && <p className="mb-2 text-center text-[12.5px] font-medium text-expense">{error}</p>}
          <button
            type="button"
            onClick={guardar}
            disabled={!completo}
            className={`ios-press w-full rounded-ios py-3.5 text-[15px] font-bold text-white ${
              completo ? "bg-accent" : "bg-brand/25"
            }`}
          >
            Guardar tarjeta
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="block text-[13px] font-semibold text-ink">
          Nombre
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Visa Galicia"
            maxLength={30}
            className={`mt-2 font-normal ${campo}`}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-[13px] font-semibold text-ink">
            Cierra el día
            <input
              type="text"
              inputMode="numeric"
              value={cierre}
              onChange={(e) => setCierre(soloDia(e.target.value))}
              placeholder="28"
              className={`mt-2 font-normal ${campo}`}
            />
          </label>
          <label className="block text-[13px] font-semibold text-ink">
            Vence el día
            <input
              type="text"
              inputMode="numeric"
              value={vencimiento}
              onChange={(e) => setVencimiento(soloDia(e.target.value))}
              placeholder="10"
              className={`mt-2 font-normal ${campo}`}
            />
          </label>
        </div>
        <p className="text-[12.5px] leading-snug text-ink-soft">
          {tarjeta
            ? "Si cambiás los días, vale para las compras nuevas. Las que ya cargaste quedan en el mes que estaban."
            : "Están en el resumen de tu tarjeta. Si cambian un poco cada mes, poné los más habituales."}
        </p>
      </div>
    </BottomSheet>
  );
}
