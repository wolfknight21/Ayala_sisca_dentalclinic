"use client"

import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export function Cargando() {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-32 text-muted-foreground">
      <Loader2 className="w-6 h-6 animate-spin" /> Cargando...
    </div>
  )
}

export function ErrorCarga({ reintentar }: { reintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 py-32 px-4 text-center">
      <h2 className="text-xl font-semibold">No pudimos cargar esta pantalla</h2>
      <p className="text-muted-foreground">Revisa tu conexión a internet e inténtalo de nuevo.</p>
      <Button onClick={reintentar}>Reintentar</Button>
    </div>
  )
}
