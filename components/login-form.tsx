"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Logo } from "@/components/shared/logo"
import { iniciarSesion } from "@/lib/actions/acceso"
import type { Negocio } from "@/lib/types"

export default function LoginForm({
  negocio, porInactividad, anio,
}: { negocio: Negocio | null; porInactividad: boolean; anio: number }) {
  const router = useRouter()
  const [mostrar, setMostrar] = useState(false)
  const [email, setEmail] = useState("")
  const [contrasena, setContrasena] = useState("")
  const [recordar, setRecordar] = useState(false)
  const [soporte, setSoporte] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cargando, iniciar] = useTransition()

  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    iniciar(async () => {
      const r = await iniciarSesion(email, contrasena, recordar)
      if (r.ok) router.replace("/dashboard")
      else setError(r.error)
    })
  }

  return (
    <div className="w-full max-w-md entrar">
      <Card className="shadow-2xl border-border">
        <CardHeader className="space-y-4">
          {/* Mientras no se conocen los datos de la clínica se reserva el espacio, sin mostrar otro logotipo. */}
          {negocio
            ? <Logo logo={negocio.logo} nombre={negocio.nombre_comercial} className="mx-auto w-20 h-20 shadow-lg" />
            : <div className="mx-auto w-20 h-20 rounded-lg bg-muted animate-pulse" aria-hidden />}
          <div className="text-center space-y-2">
            <CardTitle className="text-3xl font-bold text-foreground">{negocio?.nombre_comercial ?? "\u00a0"}</CardTitle>
            <CardDescription className="text-lg text-muted-foreground font-medium">
              SISCA - Sistema de Gestión
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          {porInactividad && !error && (
            <p role="status" className="mb-4 p-3 rounded-md bg-secondary text-sm text-center">
              Cerramos tu sesión por inactividad.
            </p>
          )}
          <form onSubmit={enviar} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Correo Electrónico</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 z-10 text-muted-foreground" size={18} />
                <Input id="email" type="email" autoComplete="username" placeholder="doctor@clinicaayala.com" value={email}
                  onChange={(e) => setEmail(e.target.value)} className="pl-10 bg-secondary border-input" required />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 z-10 text-muted-foreground" size={18} />
                <Input id="password" type={mostrar ? "text" : "password"} autoComplete="current-password"
                  placeholder="••••••••" value={contrasena} onChange={(e) => setContrasena(e.target.value)}
                  className="pl-10 pr-10 bg-secondary border-input" required />
                <button type="button" onClick={() => setMostrar(!mostrar)}
                  aria-label={mostrar ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                  {mostrar ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="rounded border-input" checked={recordar}
                  onChange={(e) => setRecordar(e.target.checked)} />
                <span className="text-muted-foreground">Recordarme</span>
              </label>
              <Link href="/auth/recuperar" className="text-accent hover:underline font-medium">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                {error}
              </div>
            )}

            <Button type="submit" disabled={cargando} className="w-full font-semibold py-6 text-base shadow-lg">
              {cargando ? (<><Loader2 className="animate-spin" /> Iniciando sesión...</>) : "Iniciar Sesión"}
            </Button>

            <div className="text-center pt-4 border-t border-border text-sm text-muted-foreground">
              ¿Necesitas ayuda?{" "}
              <button type="button" onClick={() => setSoporte(true)} className="text-accent hover:underline font-medium">
                Contactar soporte
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      <p className="text-center mt-6 text-sm text-muted-foreground">
        © {anio} {negocio && `${negocio.nombre_comercial}, `}SISCA. Todos los derechos reservados.
      </p>

      <Dialog open={soporte} onOpenChange={setSoporte}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Contactar soporte</DialogTitle>
            <DialogDescription>
              {negocio?.correo_soporte || negocio?.telefono
                ? "Escríbenos o llámanos y te ayudamos a entrar."
                : "Pide ayuda al administrador de SISCA en tu clínica."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            {negocio?.correo_soporte && (
              <p>Correo: <a className="text-accent hover:underline" href={`mailto:${negocio.correo_soporte}`}>{negocio.correo_soporte}</a></p>
            )}
            {negocio?.telefono && (
              <p>Teléfono: <a className="text-accent hover:underline" href={`tel:${negocio.telefono.replace(/[^\d+]/g, "")}`}>{negocio.telefono}</a></p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
