"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, CreditCard, Delete, MoreHorizontal, Plus, UserPlus, Wallet, X } from "lucide-react";
import {
  agruparPorPersona,
  billeterasRepo,
  esTarjeta,
  guardarMovimiento,
  planificarCompra,
  registrarDevolucion,
  registrarEntrega,
  transaccionesRepo,
  useCollection,
  useMoneda,
} from "@/lib/db";
import {
  ayerISO,
  formatDia,
  formatearMontoEnVivo,
  formatMonto,
  hoyISO,
  MAX_DECIMALES,
  MAX_DIGITOS_ENTEROS,
  nombreMes,
  rawANumero,
} from "@/lib/format";
import { useCategoriasOrdenadas } from "@/lib/useCategoriasOrdenadas";
import { categoriaAplicaA, esCategoriaElegible } from "@/lib/categoria-filtros";
import { compararRecientePrimero } from "@/lib/db/orden";
import BottomSheet from "@/components/BottomSheet";
import BotonCategoria from "@/components/BotonCategoria";
import ElegirSheet from "@/components/ElegirSheet";
import SelectorCuotas from "@/components/tarjetas/SelectorCuotas";
import TarjetaFormSheet from "@/components/tarjetas/TarjetaFormSheet";

/** Dos filas de cuatro: con más categorías, el último lugar es "Más". */
const LUGARES_CATEGORIAS = 8;

const TIPOS = [
  { tipo: "gasto", etiqueta: "Gasto", color: "text-ink" },
  { tipo: "ingreso", etiqueta: "Ingreso", color: "text-accent" },
  { tipo: "persona", etiqueta: "Me deben", color: "text-gold" },
] as const;

type Tecla =
  | { tipo: "digito"; valor: string }
  | { tipo: "coma" }
  | { tipo: "borrar" };

const FILAS_TECLADO: Tecla[][] = [
  [{ tipo: "digito", valor: "1" }, { tipo: "digito", valor: "2" }, { tipo: "digito", valor: "3" }],
  [{ tipo: "digito", valor: "4" }, { tipo: "digito", valor: "5" }, { tipo: "digito", valor: "6" }],
  [{ tipo: "digito", valor: "7" }, { tipo: "digito", valor: "8" }, { tipo: "digito", valor: "9" }],
  [{ tipo: "coma" }, { tipo: "digito", valor: "0" }, { tipo: "borrar" }],
];

/** "persona" es la carga de "Me deben": plata que le diste a alguien o que te devolvió. */
type TipoCarga = "gasto" | "ingreso" | "persona";
export default function NuevaCargaPage() {
  const billeteras = useCollection(billeterasRepo);
  const categorias = useCategoriasOrdenadas();
  const transacciones = useCollection(transaccionesRepo);
  const moneda = useMoneda();

  const router = useRouter();

  const [raw, setRaw] = useState("0");
  const [tipo, setTipo] = useState<TipoCarga>("gasto");
  const [sentido, setSentido] = useState<"di" | "devolvio">("di");
  const [personaElegida, setPersonaElegida] = useState<string | null>(null);
  /** null = no está escribiendo un nombre nuevo. */
  const [personaNueva, setPersonaNueva] = useState<string | null>(null);
  /** null = no la eligió: se usa la última con la que cargó algo. */
  const [cuentaElegida, setCuentaElegida] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [cuotas, setCuotas] = useState(1);
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [hoja, setHoja] = useState<"cuenta" | "fecha" | "nota" | "categorias" | "tarjeta" | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Mensaje de la pantalla de éxito; null = todavía no guardó. */
  const [exito, setExito] = useState<string | null>(null);
  const salida = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(salida.current), []);

  const montoNumero = rawANumero(raw);
  const esPersona = tipo === "persona";
  /** Si la plata sale de la cuenta (gasto, o le diste a alguien) o entra. */
  const sale = tipo === "gasto" || (esPersona && sentido === "di");

  // Para una devolución sólo tiene sentido elegir a quien te debe algo.
  const personas = agruparPorPersona(transacciones).filter(
    (p) => sentido === "di" || p.saldo > 0
  );
  const nombrePersona = personaNueva !== null ? personaNueva.trim() : personaElegida;
  const saldoPersona = personas.find((p) => p.nombre === personaElegida)?.saldo ?? 0;
  const deMas =
    esPersona && sentido === "devolvio" && personaElegida ? montoNumero - saldoPersona : 0;

  // Con la tarjeta sólo se gasta: la plata que entra o que prestás va a otra cuenta.
  const cuentas = tipo === "gasto" ? billeteras : billeteras.filter((b) => !b.tarjeta);
  const ultimaUsada = [...transacciones]
    .sort((a, b) => (b.creadoEn ?? 0) - (a.creadoEn ?? 0) || compararRecientePrimero(a, b))
    .find((t) => !t.transferenciaId && cuentas.some((b) => b.id === t.billeteraId))?.billeteraId;
  const cuenta =
    cuentas.find((b) => b.id === cuentaElegida) ??
    cuentas.find((b) => b.id === ultimaUsada) ??
    cuentas[0];
  const billeteraId = cuenta?.id ?? null;
  const tarjeta = esTarjeta(cuenta) ? cuenta : null;

  const puedeRegistrar =
    !exito &&
    montoNumero > 0 &&
    billeteraId !== null &&
    (!tarjeta || cuotas > 0) &&
    (esPersona ? Boolean(nombrePersona) : categoriaId !== null);

  // La categoría de sistema "Transferencia" no se ofrece para cargas manuales,
  // y sólo se muestran las categorías que aplican al tipo elegido (Gasto/Ingreso).
  const categoriasDisponibles = categorias.filter(
    (c) => tipo !== "persona" && esCategoriaElegible(c) && categoriaAplicaA(c, tipo)
  );
  const hayMas = categoriasDisponibles.length > LUGARES_CATEGORIAS;
  const categoriasALaVista = hayMas
    ? categoriasDisponibles.slice(0, LUGARES_CATEGORIAS - 1)
    : categoriasDisponibles;
  // Si eligió una de las que no entran, ocupa el último lugar para que se vea cuál es.
  const elegidaDeMas = categoriasDisponibles
    .slice(categoriasALaVista.length)
    .find((c) => c.id === categoriaId);
  if (elegidaDeMas) categoriasALaVista.splice(-1, 1, elegidaDeMas);

  /** Vuelve a la pantalla de donde vino. */
  function salir() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  function cambiarSentido(nuevo: "di" | "devolvio") {
    setSentido(nuevo);
    setPersonaNueva(null);
    setPersonaElegida(null);
    setError(null);
  }

  function cambiarTipo(nuevoTipo: TipoCarga) {
    setTipo(nuevoTipo);
    setError(null);
    if (nuevoTipo === "persona") return;
    // Si la categoría elegida no aplica al nuevo tipo, se limpia para no dejar una selección inválida.
    setCategoriaId((actual) => {
      if (!actual) return actual;
      const categoriaActual = categorias.find((c) => c.id === actual);
      if (categoriaActual && categoriaAplicaA(categoriaActual, nuevoTipo)) return actual;
      return null;
    });
  }

  function presionarTecla(tecla: Tecla) {
    setError(null);

    if (tecla.tipo === "borrar") {
      setRaw((actual) => (actual.length <= 1 ? "0" : actual.slice(0, -1)));
      return;
    }

    if (tecla.tipo === "coma") {
      setRaw((actual) => (actual.includes(",") ? actual : `${actual},`));
      return;
    }

    // tecla.tipo === "digito"
    setRaw((actual) => {
      const [entero, decimal] = actual.split(",");
      if (decimal !== undefined) {
        if (decimal.length >= MAX_DECIMALES) return actual;
        return `${entero},${decimal}${tecla.valor}`;
      }
      if (entero === "0") {
        return tecla.valor === "0" ? "0" : tecla.valor;
      }
      if (entero.length >= MAX_DIGITOS_ENTEROS) return actual;
      return `${entero}${tecla.valor}`;
    });
  }

  function registrar() {
    if (!puedeRegistrar || !billeteraId) return;

    // Antes de guardar: después, la compra ya figura como deuda de esos meses.
    const primerMes = tarjeta
      ? planificarCompra(tarjeta, montoNumero, cuotas, fecha).meses[0]
      : null;

    try {
      if (tipo === "persona") {
        const datos = {
          persona: nombrePersona ?? "",
          monto: montoNumero,
          billeteraId,
          fecha,
          descripcion,
        };
        if (sentido === "di") registrarEntrega(datos);
        else registrarDevolucion(datos);
      } else if (categoriaId) {
        guardarMovimiento({
          monto: montoNumero,
          tipo,
          billeteraId,
          categoriaId,
          descripcion: descripcion.trim(),
          fecha,
          cuotas,
        });
      }

      setError(null);
      setExito(
        primerMes
          ? cuotas > 1
            ? `La primera cuota cuenta en ${nombreMes(primerMes)}`
            : `Cuenta en ${nombreMes(primerMes)}`
          : ""
      );
      salida.current = setTimeout(salir, primerMes ? 1800 : 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la transacción.");
    }
  }

  const textoFecha = fecha === hoyISO() ? "Hoy" : fecha === ayerISO() ? "Ayer" : formatDia(fecha);
  const chip = "ios-press flex h-9 min-w-0 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium";

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-surface-base">
      {/* Arriba, lo que se elige: en un celular chico se desliza, sin mover el teclado */}
      <div className="no-scrollbar scroll-contenido min-h-0 flex-1 overflow-y-auto px-5 pb-2 pt-[calc(var(--safe-top)+12px)]">
        <header className="relative flex h-8 items-center justify-center">
          <button
            type="button"
            onClick={salir}
            aria-label="Cerrar"
            className="ios-press absolute left-0 flex h-8 w-8 items-center justify-center rounded-full bg-surface text-ink-soft"
          >
            <X size={16} />
          </button>
          <h1 className="text-[16px] font-bold text-ink">Nueva carga</h1>
        </header>

        <div className="relative mt-3 grid grid-cols-3 rounded-full bg-surface-line p-1">
          <div
            className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-surface shadow-card transition-transform duration-300 ease-ios"
            style={{ transform: `translateX(${TIPOS.findIndex((t) => t.tipo === tipo) * 100}%)` }}
          />
          {TIPOS.map((t) => (
            <button
              key={t.tipo}
              type="button"
              onClick={() => cambiarTipo(t.tipo)}
              className={`ios-press relative z-10 rounded-full py-2 text-[14px] font-semibold transition-colors duration-200 ${
                tipo === t.tipo ? t.color : "text-ink-faint"
              }`}
            >
              {t.etiqueta}
            </button>
          ))}
        </div>

        {esPersona && (
          <div className="mt-2 flex gap-2">
            {(["di", "devolvio"] as const).map((opcion) => (
              <button
                key={opcion}
                type="button"
                onClick={() => cambiarSentido(opcion)}
                className={`ios-press flex-1 rounded-ios py-2 text-[13px] font-semibold shadow-card ${
                  sentido === opcion ? "bg-gold-soft text-gold" : "bg-surface text-ink-soft"
                }`}
              >
                {opcion === "di" ? "Le di" : "Me devolvió"}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col items-center py-2">
          <p
            className={`figure-amount text-[46px] font-bold leading-none tracking-tight transition-colors duration-200 ${
              esPersona ? "text-gold" : tipo === "gasto" ? "text-expense" : "text-accent"
            }`}
          >
            {montoNumero > 0 ? (sale ? "−" : "+") : ""}${formatearMontoEnVivo(raw)}
          </p>
        </div>

        {/* Cuenta, fecha y nota: ya vienen elegidas, se tocan sólo para cambiarlas */}
        <div className="flex justify-center gap-2">
          <button type="button" onClick={() => setHoja("cuenta")} className={`${chip} bg-brand text-white`}>
            {tarjeta && <CreditCard size={14} className="shrink-0" />}
            <span className="truncate">{cuenta?.nombre ?? "Elegí una cuenta"}</span>
            <ChevronDown size={14} className="shrink-0" />
          </button>
          <button type="button" onClick={() => setHoja("fecha")} className={`${chip} shrink-0 bg-surface text-ink`}>
            {textoFecha}
            <ChevronDown size={14} />
          </button>
          <button type="button" onClick={() => setHoja("nota")} className={`${chip} bg-surface text-ink`}>
            {descripcion.trim() ? (
              <span className="truncate">{descripcion}</span>
            ) : (
              <>
                <Plus size={14} /> Nota
              </>
            )}
          </button>
        </div>

        {tarjeta && (
          <div className="mt-3">
            <SelectorCuotas
              tarjeta={tarjeta}
              monto={montoNumero}
              fecha={fecha}
              cuotas={cuotas}
              onCambio={setCuotas}
            />
          </div>
        )}

        {/* Persona o categoría (obligatorio) */}
        {esPersona ? (
          <section className="mt-4">
            <h2 className="mb-2 px-0.5 text-[13px] font-semibold text-ink">
              {sentido === "di" ? "¿A quién?" : "¿Quién?"}
            </h2>
            <div className="flex flex-wrap gap-2">
              {personas.map((p) => {
                const activa = personaNueva === null && personaElegida === p.nombre;
                return (
                  <button
                    key={p.clave}
                    type="button"
                    onClick={() => {
                      setError(null);
                      setPersonaNueva(null);
                      setPersonaElegida(p.nombre);
                    }}
                    className={`ios-press rounded-full px-3.5 py-2 text-[13px] font-medium shadow-card ${
                      activa ? "bg-gold-soft text-gold" : "bg-surface text-ink"
                    }`}
                  >
                    {p.nombre}
                    {p.saldo > 0 && (
                      <span className={activa ? "text-gold" : "text-ink-faint"}>
                        {" "}
                        · {formatMonto(p.saldo, moneda)}
                      </span>
                    )}
                  </button>
                );
              })}
              {sentido === "di" && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setPersonaElegida(null);
                    setPersonaNueva((actual) => actual ?? "");
                  }}
                  className={`ios-press flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium shadow-card ${
                    personaNueva !== null ? "bg-gold-soft text-gold" : "bg-surface text-ink"
                  }`}
                >
                  <UserPlus size={14} />
                  Otra persona
                </button>
              )}
              {sentido === "devolvio" && personas.length === 0 && (
                <p className="py-2 text-[13px] text-ink-faint">Nadie te debe plata.</p>
              )}
            </div>
            {personaNueva !== null && (
              <input
                type="text"
                value={personaNueva}
                onChange={(e) => setPersonaNueva(e.target.value)}
                placeholder="Nombre, ej: Mamá"
                aria-label="Nombre de la persona"
                maxLength={30}
                autoFocus
                className="mt-2 w-full rounded-ios bg-surface p-3 text-[14px] text-ink shadow-card outline-none placeholder:text-ink-faint"
              />
            )}
            <p className="mt-2 px-0.5 text-[12px] text-ink-faint">
              {deMas > 0
                ? `Son ${formatMonto(deMas, moneda)} de más: esa parte cuenta como ingreso.`
                : `No cuenta como ${sentido === "di" ? "gasto" : "ingreso"}.`}
            </p>
          </section>
        ) : (
          <section className="mt-4 grid grid-cols-4 gap-2" aria-label="Categoría">
            {categoriasALaVista.map((c) => (
              <BotonCategoria
                key={c.id}
                categoria={c}
                todas={categorias}
                activa={categoriaId === c.id}
                onElegir={() => setCategoriaId(c.id)}
              />
            ))}
            {hayMas && (
              <button
                type="button"
                onClick={() => setHoja("categorias")}
                className="ios-press flex h-[62px] flex-col items-center justify-center gap-1.5 rounded-[18px] bg-surface-raised text-ink"
              >
                <MoreHorizontal size={21} className="text-ink-soft" />
                <span className="text-[11px] font-medium leading-tight">Más</span>
              </button>
            )}
            {categoriasDisponibles.length === 0 && (
              <p className="col-span-4 py-2 text-center text-[13px] text-ink-soft">
                Todavía no hay categorías de {tipo === "gasto" ? "gastos" : "ingresos"}.
              </p>
            )}
          </section>
        )}
      </div>

      {/* Abajo, siempre a mano: teclado y botón de guardar */}
      <div className="shrink-0 bg-surface-base px-5 pb-[calc(var(--safe-bottom)+12px)] pt-2">
        {/* Teclado numérico propio (no dispara el teclado nativo) */}
        <div className="mb-2.5 grid grid-cols-3 gap-2">
          {FILAS_TECLADO.flat().map((tecla, i) => (
            <button
              key={i}
              type="button"
              onClick={() => presionarTecla(tecla)}
              aria-label={
                tecla.tipo === "borrar" ? "Borrar" : tecla.tipo === "coma" ? "Coma decimal" : tecla.valor
              }
              className="ios-press flex h-[clamp(38px,6dvh,48px)] items-center justify-center rounded-ios bg-surface text-[20px] font-semibold text-ink shadow-card"
            >
              {tecla.tipo === "borrar" ? (
                <Delete size={20} className="text-ink-soft" />
              ) : tecla.tipo === "coma" ? (
                ","
              ) : (
                tecla.valor
              )}
            </button>
          ))}
        </div>

        {error && (
          <p className="mb-2 text-center text-[12.5px] font-medium text-expense">{error}</p>
        )}
        <button
          type="button"
          onClick={registrar}
          disabled={!puedeRegistrar}
          className={`ios-press w-full rounded-ios py-4 text-[16px] font-bold text-white transition-colors duration-200 ${
            puedeRegistrar ? "bg-accent" : "bg-brand/25"
          }`}
        >
          {esPersona ? "Guardar" : tipo === "gasto" ? "Guardar gasto" : "Guardar ingreso"}
        </button>
      </div>

      {exito !== null && (
        <div
          role="status"
          className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-surface-base/95 backdrop-blur-sm"
        >
          <div className="flex h-20 w-20 animate-pop-in items-center justify-center rounded-full bg-accent text-white shadow-fab">
            <Check size={36} strokeWidth={3} />
          </div>
          <p className="animate-pop-in text-[15px] font-semibold text-ink">¡Guardado!</p>
          {exito && <p className="animate-pop-in text-[13px] text-ink-soft">{exito}</p>}
        </div>
      )}

      <ElegirSheet
        abierto={hoja === "cuenta"}
        onCerrar={() => setHoja((h) => (h === "cuenta" ? null : h))}
        titulo={sale ? "¿De dónde sale?" : "¿A dónde entra?"}
        opciones={cuentas.map((b) => ({
          id: b.id,
          titulo: b.nombre,
          detalle: b.tarjeta ? "Tarjeta de crédito" : undefined,
          icono: b.tarjeta ? (
            <CreditCard size={18} className="text-ink-soft" />
          ) : (
            <Wallet size={18} className="text-ink-soft" />
          ),
        }))}
        elegida={billeteraId}
        onElegir={setCuentaElegida}
      >
        {tipo === "gasto" && (
          <button
            type="button"
            onClick={() => setHoja("tarjeta")}
            className="ios-press mt-3 flex w-full items-center justify-center gap-1.5 py-2.5 text-[14px] font-semibold text-accent"
          >
            <Plus size={16} />
            Agregar tarjeta de crédito
          </button>
        )}
      </ElegirSheet>

      <ElegirSheet
        abierto={hoja === "fecha"}
        onCerrar={() => setHoja(null)}
        titulo={tarjeta ? "¿Qué día compraste?" : "Fecha"}
        opciones={[
          { id: hoyISO(), titulo: "Hoy" },
          { id: ayerISO(), titulo: "Ayer" },
        ]}
        elegida={fecha}
        onElegir={setFecha}
      >
        <label className="mt-3 flex items-center gap-3 rounded-ios bg-surface p-4 text-[14px] font-medium text-ink shadow-card">
          Otro día
          <input
            type="date"
            value={fecha}
            max={hoyISO()}
            onChange={(e) => e.target.value && setFecha(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-right text-[16px] text-ink outline-none"
          />
        </label>
        <button
          type="button"
          onClick={() => setHoja(null)}
          className="ios-press mt-3 w-full rounded-ios bg-accent py-3.5 text-[15px] font-bold text-white"
        >
          Listo
        </button>
      </ElegirSheet>

      <BottomSheet abierto={hoja === "nota"} onCerrar={() => setHoja(null)} titulo="Nota">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setHoja(null);
          }}
        >
          <input
            type="text"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Ej: Almuerzo con amigos"
            aria-label="Nota"
            maxLength={60}
            autoFocus
            enterKeyHint="done"
            className="w-full rounded-ios bg-surface p-3.5 text-[16px] text-ink shadow-card outline-none placeholder:text-ink-faint"
          />
          <button
            type="submit"
            className="ios-press mt-3 w-full rounded-ios bg-accent py-3.5 text-[15px] font-bold text-white"
          >
            Listo
          </button>
        </form>
      </BottomSheet>

      <BottomSheet abierto={hoja === "categorias"} onCerrar={() => setHoja(null)} titulo="Categoría">
        <div className="grid grid-cols-4 gap-2">
          {categoriasDisponibles.map((c) => (
            <BotonCategoria
              key={c.id}
              categoria={c}
              todas={categorias}
              activa={categoriaId === c.id}
              onElegir={() => {
                setCategoriaId(c.id);
                setHoja(null);
              }}
            />
          ))}
        </div>
      </BottomSheet>

      <TarjetaFormSheet
        abierto={hoja === "tarjeta"}
        onCerrar={() => setHoja(null)}
        onGuardada={setCuentaElegida}
      />
    </div>
  );
}
