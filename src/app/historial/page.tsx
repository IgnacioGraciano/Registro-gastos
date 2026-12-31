import CategoriasConfigRow from "@/components/configuracion/CategoriasConfigRow";
import MonedaConfigRow from "@/components/configuracion/MonedaConfigRow";
import CuentasConfigRow from "@/components/configuracion/CuentasConfigRow";
import SuscripcionesConfigRow from "@/components/configuracion/SuscripcionesConfigRow";
import NubeConfigRow from "@/components/nube/NubeConfigRow";
import NotaPrivacidad from "@/components/nube/NotaPrivacidad";
import BackupConfigRow from "@/components/configuracion/BackupConfigRow";

export default function ConfiguracionPage() {
  return (
    <div className="flex flex-col gap-6 px-5 pt-[calc(var(--safe-top)+18px)] sm:pt-6">
      <header>
        <h1 className="font-display text-[22px] font-semibold tracking-tight text-ink">
          Configuración
        </h1>
      </header>

      <section className="overflow-hidden rounded-ios bg-surface shadow-card">
        <CuentasConfigRow />
        <SuscripcionesConfigRow />
        <CategoriasConfigRow />
        <MonedaConfigRow />
        <NubeConfigRow />
        <BackupConfigRow />
      </section>

      <NotaPrivacidad />
    </div>
  );
}
