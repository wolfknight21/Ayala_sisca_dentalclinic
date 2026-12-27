"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TarjetaAcceso } from "@/components/shared/tarjeta-acceso"
import { cambiarContrasena } from "@/lib/actions/acceso"

export default function NuevaContrasenaPage() {
  const router = useRouter()
  const [nueva, setNueva] = useState("")
  const [repetir, setRepetir] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [cargando, iniciar] = useTransition()

  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    if (nueva !== repetir) return setError("Las contraseñas no coinciden.")
    setError(null)
    iniciar(async () => {
      const r = await cambiarContrasena(nueva)
      if (!r.ok) return setError(r.error)
      toast.success("Contraseña actualizada.")
      router.replace("/dashboard")
    })
  }

  return (
    <TarjetaAcceso titulo="Nueva contraseña" descripcion="Usa al menos 8 caracteres.">
      <form className="space-y-4" onSubmit={enviar}>
        <div className="space-y-2">
          <Label htmlFor="nueva">Contraseña nueva</Label>
          <Input id="nueva" type="password" autoComplete="new-password" minLength={8} required value={nueva} onChange={(e) => setNueva(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="repetir">Repite la contraseña</Label>
          <Input id="repetir" type="password" autoComplete="new-password" minLength={8} required value={repetir} onChange={(e) => setRepetir(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" disabled={cargando}>{cargando ? "Guardando..." : "Guardar contraseña"}</Button>
      </form>
      <p className="text-center mt-4 text-sm">
        <Link href="/dashboard" className="text-accent hover:underline">Volver al panel</Link>
      </p>
    </TarjetaAcceso>
  )
}
