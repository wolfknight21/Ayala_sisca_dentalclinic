"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { CondicionPieza, PiezaMarcada } from "@/lib/types"

export const CONDICIONES: { value: CondicionPieza; label: string; color: string }[] = [
  { value: "normal", label: "Normal", color: "bg-white border" },
  { value: "caries", label: "Caries", color: "bg-red-500" },
  { value: "extraccion", label: "Extracción", color: "bg-gray-400" },
  { value: "tratamiento", label: "Tratamiento", color: "bg-blue-500" },
  { value: "corona", label: "Corona", color: "bg-amber-400" },
  { value: "puente", label: "Puente", color: "bg-emerald-500" },
]
export const nombreCondicion = (c: CondicionPieza) => CONDICIONES.find((x) => x.value === c)!.label

// Tooth condition colors
const toothConditionColors: Record<CondicionPieza, string> = {
  normal: "fill-white stroke-foreground/70",
  caries: "fill-red-500 stroke-red-700",
  extraccion: "fill-gray-400 stroke-gray-600",
  tratamiento: "fill-blue-500 stroke-blue-700",
  corona: "fill-amber-400 stroke-amber-600",
  puente: "fill-emerald-500 stroke-emerald-700",
}

// Tooth component for odontogram
function Tooth({
  id,
  condition,
  onClick,
  isUpper,
  disabled,
}: {
  id: number
  condition: CondicionPieza
  onClick: () => void
  isUpper: boolean
  disabled: boolean
}) {
  const colorClass = toothConditionColors[condition]

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group relative rounded focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed"
      aria-label={`Pieza ${id}: ${nombreCondicion(condition)}`}
      title={`Pieza ${id} - ${nombreCondicion(condition)}`}
    >
      <svg
        viewBox="0 0 40 60"
        className={`w-8 h-12 transition-all hover:scale-110 ${colorClass}`}
      >
        {isUpper ? (
          // Upper tooth shape
          <>
            <path
              d="M8 10 Q5 25 8 45 Q12 55 20 55 Q28 55 32 45 Q35 25 32 10 Q28 2 20 2 Q12 2 8 10"
              strokeWidth="1.5"
            />
            <path
              d="M12 20 Q15 18 20 18 Q25 18 28 20"
              fill="none"
              strokeWidth="1"
              className="stroke-foreground/30"
            />
            <path
              d="M14 30 Q17 28 20 28 Q23 28 26 30"
              fill="none"
              strokeWidth="1"
              className="stroke-foreground/30"
            />
          </>
        ) : (
          // Lower tooth shape
          <>
            <path
              d="M8 50 Q5 35 8 15 Q12 5 20 5 Q28 5 32 15 Q35 35 32 50 Q28 58 20 58 Q12 58 8 50"
              strokeWidth="1.5"
            />
            <path
              d="M12 40 Q15 42 20 42 Q25 42 28 40"
              fill="none"
              strokeWidth="1"
              className="stroke-foreground/30"
            />
            <path
              d="M14 30 Q17 32 20 32 Q23 32 26 30"
              fill="none"
              strokeWidth="1"
              className="stroke-foreground/30"
            />
          </>
        )}
      </svg>
      <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground font-mono">
        {id}
      </span>
      {condition !== "normal" && (
        <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-primary border border-background" />
      )}
    </button>
  )
}

// Odontogram component
export function Odontogram({
  teeth,
  onToothClick,
  disabled,
}: {
  teeth: PiezaMarcada[]
  onToothClick: (id: number) => void
  disabled: boolean
}) {
  // Upper teeth: 18-11 (right), 21-28 (left)
  const upperRight = [18, 17, 16, 15, 14, 13, 12, 11]
  const upperLeft = [21, 22, 23, 24, 25, 26, 27, 28]
  // Lower teeth: 48-41 (right), 31-38 (left)
  const lowerRight = [48, 47, 46, 45, 44, 43, 42, 41]
  const lowerLeft = [31, 32, 33, 34, 35, 36, 37, 38]

  const getToothCondition = (id: number): CondicionPieza => {
    const tooth = teeth.find((t) => t.id === id)
    return tooth?.condition || "normal"
  }

  return (
    <div className="flex flex-col items-center gap-8 p-4 min-w-[640px]">
      {/* Upper teeth */}
      <div className="flex items-end gap-1">
        <div className="flex gap-1">
          {upperRight.map((id) => (
            <Tooth
              key={id}
              id={id}
              condition={getToothCondition(id)}
              onClick={() => onToothClick(id)}
              isUpper={true}
              disabled={disabled}
            />
          ))}
        </div>
        <div className="w-px h-16 bg-border mx-2" />
        <div className="flex gap-1">
          {upperLeft.map((id) => (
            <Tooth
              key={id}
              id={id}
              condition={getToothCondition(id)}
              onClick={() => onToothClick(id)}
              isUpper={true}
              disabled={disabled}
            />
          ))}
        </div>
      </div>

      {/* Center line */}
      <div className="w-full h-px bg-border" />

      {/* Lower teeth */}
      <div className="flex items-start gap-1">
        <div className="flex gap-1">
          {lowerRight.map((id) => (
            <Tooth
              key={id}
              id={id}
              condition={getToothCondition(id)}
              onClick={() => onToothClick(id)}
              isUpper={false}
              disabled={disabled}
            />
          ))}
        </div>
        <div className="w-px h-16 bg-border mx-2" />
        <div className="flex gap-1">
          {lowerLeft.map((id) => (
            <Tooth
              key={id}
              id={id}
              condition={getToothCondition(id)}
              onClick={() => onToothClick(id)}
              isUpper={false}
              disabled={disabled}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

// Condition selector dialog
export function ConditionDialog({
  open,
  onClose,
  toothId,
  currentCondition,
  onSelect,
}: {
  open: boolean
  onClose: () => void
  toothId: number | null
  currentCondition: CondicionPieza
  onSelect: (condition: CondicionPieza) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pieza Dental #{toothId}</DialogTitle>
          <DialogDescription>
            Seleccione el estado de la pieza dental
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-4">
          {CONDICIONES.map((cond) => (
            <button
              type="button"
              key={cond.value}
              onClick={() => {
                onSelect(cond.value)
                onClose()
              }}
              className={`flex items-center gap-3 p-3 rounded-lg border transition-all hover:scale-105 ${
                currentCondition === cond.value
                  ? "ring-2 ring-primary border-primary"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <span className={`w-5 h-5 rounded-full ${cond.color}`} />
              <span className="font-medium">{cond.label}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
