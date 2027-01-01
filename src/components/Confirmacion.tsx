/** Pregunta en el lugar antes de hacer algo que no se puede deshacer. */
export default function Confirmacion({
  texto,
  accion,
  onCancelar,
  onConfirmar,
}: {
  texto: string;
  accion: string;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <div className="mx-3 mb-3 rounded-[16px] bg-expense-soft p-3">
      <p className="mb-2 text-center text-[12.5px] font-medium text-expense">{texto}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancelar}
          className="ios-press flex-1 rounded-ios bg-surface py-2 text-[13px] font-semibold text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirmar}
          className="ios-press flex-1 rounded-ios bg-expense py-2 text-[13px] font-semibold text-white"
        >
          {accion}
        </button>
      </div>
    </div>
  );
}
