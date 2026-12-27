"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import type { Resultado } from "@/lib/types"

/** Ejecuta una acción del servidor, avisa el resultado y evita envíos dobles. */
export function useAccion() {
  const [pendiente, iniciar] = useTransition()
  const ejecutar = (accion: () => Promise<Resultado>, alTerminar?: (codigo?: string) => void) => {
    if (pendiente) return
    iniciar(async () => {
      try {
        const r = await accion()
        if (!r.ok) return void toast.error(r.error)
        if (r.mensaje) toast.success(r.mensaje)
        alTerminar?.(r.codigo)
      } catch {
        toast.error("No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.")
      }
    })
  }
  return { pendiente, ejecutar }
}
