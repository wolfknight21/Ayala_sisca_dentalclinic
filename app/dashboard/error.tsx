"use client"

import { Button } from "@/components/ui/button"

export default function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-32 px-4 text-center">
      <h2 className="text-xl font-semibold">No pudimos cargar esta pantalla</h2>
      <p className="text-muted-foreground">Revisa tu conexión a internet e inténtalo de nuevo.</p>
      <Button onClick={reset}>Reintentar</Button>
    </div>
  )
}
