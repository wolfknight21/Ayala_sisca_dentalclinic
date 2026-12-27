import { Loader2 } from "lucide-react"

export default function Cargando() {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-32 text-muted-foreground">
      <Loader2 className="w-6 h-6 animate-spin" /> Cargando...
    </div>
  )
}
