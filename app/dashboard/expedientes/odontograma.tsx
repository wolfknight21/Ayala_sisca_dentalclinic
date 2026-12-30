"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PIEZA } from "@/lib/pdf"
import { cn } from "@/lib/utils"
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

const toothConditionColors: Record<CondicionPieza, string> = {
  normal: "fill-white stroke-foreground/70",
  caries: "fill-red-500 stroke-red-700",
  extraccion: "fill-gray-400 stroke-gray-600",
  tratamiento: "fill-blue-500 stroke-blue-700",
  corona: "fill-amber-400 stroke-amber-600",
  puente: "fill-emerald-500 stroke-emerald-700",
}

/** Pieza con su número y, como en la ficha impresa, la letra de su condición. */
function Tooth({ id, condition, onClick, isUpper, disabled, etiqueta, resaltada }: {
  id: number; condition: CondicionPieza; onClick: () => void; isUpper: boolean; disabled: boolean; etiqueta?: string; resaltada?: boolean
}) {
  const numero = <span className="font-mono text-[11px] @2xl:text-xs text-muted-foreground">{id}</span>
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn("group flex min-w-0 flex-1 max-w-14 flex-col items-center gap-1 rounded focus-visible:outline-2 focus-visible:outline-ring",
        etiqueta ? "disabled:cursor-default" : "disabled:cursor-not-allowed", resaltada && "bg-primary/15 ring-2 ring-primary")}
      aria-label={`${etiqueta ? `${etiqueta}, pieza` : "Pieza"} ${id}: ${nombreCondicion(condition)}${resaltada ? " (cambió)" : ""}`}
      title={`Pieza ${id} - ${nombreCondicion(condition)}`}
    >
      {isUpper && numero}
      <svg viewBox="4 0 32 60" className={`w-full transition-transform group-enabled:group-hover:scale-110 ${toothConditionColors[condition]}`}>
        <path
          d={isUpper
            ? "M8 10 Q5 25 8 45 Q12 55 20 55 Q28 55 32 45 Q35 25 32 10 Q28 2 20 2 Q12 2 8 10"
            : "M8 50 Q5 35 8 15 Q12 5 20 5 Q28 5 32 15 Q35 35 32 50 Q28 58 20 58 Q12 58 8 50"}
          strokeWidth="1.5"
        />
        {condition === "normal" ? (
          <path
            d={isUpper ? "M12 20 Q15 18 20 18 Q25 18 28 20 M14 30 Q17 28 20 28 Q23 28 26 30" : "M12 40 Q15 42 20 42 Q25 42 28 40 M14 30 Q17 32 20 32 Q23 32 26 30"}
            fill="none" strokeWidth="1" className="stroke-foreground/30"
          />
        ) : (
          <text x="20" y="35" textAnchor="middle" fontSize="15" fontWeight="700" className="fill-black stroke-none">{PIEZA[condition].letra}</text>
        )}
      </svg>
      {!isUpper && numero}
    </button>
  )
}

const ARCADAS = [
  { superior: true, lados: [{ nombre: "Superior derecha", piezas: [18, 17, 16, 15, 14, 13, 12, 11] }, { nombre: "Superior izquierda", piezas: [21, 22, 23, 24, 25, 26, 27, 28] }] },
  { superior: false, lados: [{ nombre: "Inferior derecha", piezas: [48, 47, 46, 45, 44, 43, 42, 41] }, { nombre: "Inferior izquierda", piezas: [31, 32, 33, 34, 35, 36, 37, 38] }] },
]

/** Las piezas crecen con el espacio disponible. En un teléfono cada cuadrante va en su propia fila. */
export function Odontogram({ teeth, onToothClick, disabled, etiqueta, resaltar }: {
  teeth: PiezaMarcada[]; onToothClick?: (id: number) => void; disabled: boolean
  /** Distingue los odontogramas de solo lectura del que se está editando. */
  etiqueta?: string; resaltar?: number[]
}) {
  const condicion = (id: number) => teeth.find((t) => t.id === id)?.condition ?? "normal"
  return (
    <div className="@container">
      <div className="mx-auto max-w-5xl divide-y divide-border">
        {ARCADAS.map(({ superior, lados }) => (
          <div key={lados[0].nombre} className="flex flex-col gap-4 py-4 @lg:flex-row @lg:gap-0 @lg:divide-x @lg:divide-border">
            {lados.map(({ nombre, piezas }, i) => (
              <div key={nombre} className={`min-w-0 flex-1 ${i === 0 ? "@lg:pr-3" : "@lg:pl-3"}`}>
                <p className="mb-1 text-center text-xs text-muted-foreground @lg:hidden">{nombre}</p>
                <div className={`flex justify-center gap-1 @2xl:gap-1.5 ${i === 0 ? "@lg:justify-end" : "@lg:justify-start"}`}>
                  {piezas.map((id) => (
                    <Tooth key={id} id={id} condition={condicion(id)} onClick={() => onToothClick?.(id)} isUpper={superior} disabled={disabled}
                      etiqueta={etiqueta} resaltada={resaltar?.includes(id)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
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
