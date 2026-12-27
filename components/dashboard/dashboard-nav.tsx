"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, Home, KeyRound, LogOut, Menu, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Logo } from "@/components/shared/logo"
import { cerrarSesion } from "@/lib/actions/acceso"
import { MODULOS } from "@/lib/modulos"
import { useSesion } from "./contexto"

export function DashboardNav() {
  const ruta = usePathname()
  const { sesion, negocio, puede } = useSesion()
  const [abierto, setAbierto] = useState(false)
  const permitidos = MODULOS.filter((m) => puede(m.permiso))
  const principales = [
    { href: "/dashboard", label: "Inicio", icon: Home },
    ...permitidos.filter((m) => m.grupo !== "sistema"),
  ]
  const sistema = permitidos.filter((m) => m.grupo === "sistema")
  const activa = (href: string) => (href === "/dashboard" ? ruta === href : ruta.startsWith(href))
  const nombre = `${sesion.nombre} ${sesion.apellido}`.trim() || sesion.email

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="contenido flex h-16 items-center justify-between gap-3">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2" title={negocio.nombre_comercial}>
          <Logo logo={negocio.logo} nombre={negocio.nombre_comercial} className="w-8 h-8 shrink-0" />
          <span className="truncate font-semibold sm:text-lg">{negocio.nombre_comercial}</span>
        </Link>

        <nav className="hidden xl:flex shrink-0 items-center gap-1">
          {principales.map(({ href, label, icon: Icon }) => (
            <Button key={href} asChild variant={activa(href) ? "secondary" : "ghost"} size="sm">
              <Link href={href} aria-current={activa(href) ? "page" : undefined}><Icon /> {label}</Link>
            </Button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" aria-label="Menú del usuario">
                <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="text-primary" />
                </span>
                <span className="hidden sm:inline-block max-w-[150px] truncate">{nombre}</span>
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>
                <p className="text-sm font-medium truncate">{nombre}</p>
                <p className="text-xs text-muted-foreground truncate">{sesion.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {sistema.map(({ href, label, icon: Icon }) => (
                <DropdownMenuItem key={href} asChild><Link href={href}><Icon /> {label}</Link></DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild>
                <Link href="/auth/nueva-contrasena"><KeyRound /> Cambiar contraseña</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void cerrarSesion()} className="text-destructive cursor-pointer">
                <LogOut /> Cerrar Sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Sheet open={abierto} onOpenChange={setAbierto}>
            <SheetTrigger asChild className="xl:hidden">
              <Button variant="ghost" size="icon" aria-label="Abrir menú"><Menu /></Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px]" aria-describedby={undefined}>
              <SheetTitle className="sr-only">Menú</SheetTitle>
              <nav className="flex flex-col gap-2 mt-8 px-2">
                {[...principales, ...sistema].map(({ href, label, icon: Icon }) => (
                  <Button key={href} asChild variant={activa(href) ? "secondary" : "ghost"} className="w-full justify-start">
                    <Link href={href} onClick={() => setAbierto(false)}><Icon /> {label}</Link>
                  </Button>
                ))}
                <hr className="my-4" />
                <Button variant="ghost" className="w-full justify-start text-destructive" onClick={() => void cerrarSesion()}>
                  <LogOut /> Cerrar Sesión
                </Button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
