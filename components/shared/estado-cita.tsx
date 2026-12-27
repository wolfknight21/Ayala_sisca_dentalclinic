import { Badge } from "@/components/ui/badge"
import type { EstadoCita } from "@/lib/types"

const COLORES: Record<EstadoCita, string> = {
  Pendiente: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Confirmada: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "En Progreso": "bg-purple-500/10 text-purple-600 border-purple-500/20",
  Completada: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  Cancelada: "bg-red-500/10 text-red-600 border-red-500/20",
}

export const EstadoCitaBadge = ({ estado }: { estado: EstadoCita }) => (
  <Badge className={`${COLORES[estado]} border`}>{estado}</Badge>
)
