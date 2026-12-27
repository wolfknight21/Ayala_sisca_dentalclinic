"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TarjetaAcceso } from "@/components/shared/tarjeta-acceso"
import { pedirRecuperacion } from "@/lib/actions/acceso"
import type { Resultado } from "@/lib/types"

export default function RecuperarPage() {
  const [email, setEmail] = useState("")
  const [r, setR] = useState<Resultado | null>(null)
  const [cargando, iniciar] = useTransition()

  return (
    <TarjetaAcceso titulo="Recuperar contraseña" descripcion="Te enviaremos un enlace. Ábrelo en este mismo navegador.">
      {r?.ok ? (
        <p role="status" className="p-3 rounded-md bg-secondary text-sm">{r.mensaje}</p>
      ) : (
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault()
          iniciar(async () => setR(await pedirRecuperacion(email)))
        }}>
          <div className="space-y-2">
            <Label htmlFor="email">Correo Electrónico</Label>
            <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {r && !r.ok && <p role="alert" className="text-sm text-destructive">{r.error}</p>}
          <Button className="w-full" disabled={cargando}>{cargando ? "Enviando..." : "Enviar enlace"}</Button>
        </form>
      )}
      <p className="text-center mt-4 text-sm">
        <Link href="/" className="text-accent hover:underline">Volver al inicio de sesión</Link>
      </p>
    </TarjetaAcceso>
  )
}
