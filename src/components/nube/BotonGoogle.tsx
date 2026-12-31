"use client";

import { useEffect, useState } from "react";
import { entrar, prepararEntrada } from "@/lib/nube/sync";

export default function BotonGoogle() {
  const [listo, setListo] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [sinConexion, setSinConexion] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    prepararEntrada().then(
      () => vigente && setListo(true),
      () => vigente && setSinConexion(true)
    );
    return () => {
      vigente = false;
    };
  }, [intento]);

  // Si vuelve atrás desde la página de Google, el botón tiene que servir de nuevo.
  useEffect(() => {
    const alVolver = () => setEntrando(false);
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);

  function alTocar() {
    if (sinConexion) {
      setSinConexion(false);
      setIntento((n) => n + 1);
      return;
    }
    setEntrando(true);
    void entrar().finally(() => setEntrando(false));
  }

  return (
    <button
      type="button"
      onClick={alTocar}
      disabled={entrando || (!listo && !sinConexion)}
      className="ios-press flex w-full items-center justify-center gap-2.5 rounded-ios bg-white py-3.5 text-[15px] font-bold text-[#1f1f1f] disabled:opacity-60"
    >
      <LogoGoogle />
      {sinConexion ? "Sin conexión. Reintentar" : entrando ? "Entrando…" : "Entrar con Google"}
    </button>
  );
}

export function LogoGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
