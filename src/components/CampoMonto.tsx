import { formatearMontoEnVivo, limpiarMontoEscrito } from "@/lib/format";

interface Props {
  /** Monto "crudo", sin separador de miles y con coma decimal ("50000,5"). Se lee con `rawANumero`. */
  raw: string;
  onCambio: (raw: string) => void;
  className: string;
  etiqueta: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** Para saldos de cuentas, que pueden estar en rojo. */
  permiteNegativo?: boolean;
}

/**
 * Campo para escribir montos como se escriben acá: el punto separa miles y la
 * coma, decimales. No usar `<input type="number">` para plata: toma el punto
 * como decimal y "50.000" queda en 50.
 */
export default function CampoMonto({
  raw,
  onCambio,
  className,
  etiqueta,
  placeholder = "$0",
  autoFocus,
  permiteNegativo,
}: Props) {
  const signo = permiteNegativo && raw.startsWith("-") ? "-" : "";
  const cifra = raw.replace("-", "");

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-label={etiqueta}
      value={signo + (cifra === "" ? "" : formatearMontoEnVivo(cifra))}
      onChange={(e) => {
        const menos = permiteNegativo && e.target.value.trim().startsWith("-") ? "-" : "";
        onCambio(menos + limpiarMontoEscrito(e.target.value));
      }}
      placeholder={placeholder}
      autoFocus={autoFocus}
      className={className}
    />
  );
}
