"use client"

import { LogOut, Stethoscope, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSesion } from "@/components/dashboard/contexto"
import { cerrarSesion } from "@/lib/actions/acceso"

export function PageHeader({ title, description }: { title: string; description: string }) {
  const { sesion } = useSesion()
  return (
    <header className="border-b border-border/40 bg-card/50">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 shrink-0 bg-primary rounded-lg flex items-center justify-center">
            <Stethoscope className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary">
            <User className="w-4 h-4 text-muted-foreground" />
            <div>
              <span className="text-sm font-medium block">{`${sesion.nombre} ${sesion.apellido}`.trim() || sesion.email}</span>
              <span className="text-xs text-muted-foreground">{sesion.roles.join(", ") || "Sin rol"}</span>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => void cerrarSesion()} aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut />
          </Button>
        </div>
      </div>
    </header>
  )
}
