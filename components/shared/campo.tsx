import { useId } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function Campo({ etiqueta, valor, onCambio, ...props }: {
  etiqueta: string; valor: string; onCambio?: (v: string) => void
} & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  const id = useId()
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} value={valor} onChange={(e) => onCambio?.(e.target.value)} readOnly={!onCambio}
        className={onCambio ? undefined : "bg-muted/50"} {...props} />
    </div>
  )
}

export function Selector({ etiqueta, valor, onCambio, opciones, marcador = "Seleccione...", disabled }: {
  etiqueta: string; valor: string; onCambio: (v: string) => void
  opciones: readonly { value: string; label: string }[]; marcador?: string; disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="space-y-2 min-w-0">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Select value={valor} onValueChange={onCambio} disabled={disabled}>
        <SelectTrigger id={id} className="w-full"><SelectValue placeholder={marcador} /></SelectTrigger>
        <SelectContent>
          {opciones.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}
