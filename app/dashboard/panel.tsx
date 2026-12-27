"use client"

import { useState } from "react"
import Link from "next/link"
import {
  Calendar, CalendarDays, CalendarRange, CheckCircle2, Clock, Plus, TrendingUp, UserCog, XCircle,
} from "lucide-react"
import { useSesion } from "@/components/dashboard/contexto"
import { EstadoCitaBadge } from "@/components/shared/estado-cita"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { enPeriodo, formatoFecha, formatoHora, type Periodo } from "@/lib/fechas"
import { MODULOS } from "@/lib/modulos"
import type { Cita } from "@/lib/types"

const PERIODOS = [
  { id: "dia", label: "Día", icon: Calendar },
  { id: "semana", label: "Semana", icon: CalendarDays },
  { id: "mes", label: "Mes", icon: CalendarRange },
] as const

const ROLES_BASE = [
  ["Administrativo", "Acceso total"], ["Odontólogos", "Área clínica"], ["Asistente", "Soporte y citas"],
]

export function PanelControl({ citas, hoy, estadisticas, sinPermiso }: {
  citas: Cita[] | null
  hoy: string
  estadisticas: { usuarios: number; roles: number; permisos: number } | null
  sinPermiso: boolean
}) {
  const { negocio, puede } = useSesion()
  const [periodo, setPeriodo] = useState<Periodo>("dia")
  const lista = citas ?? []
  const cuenta = (f: (c: Cita) => boolean) => lista.filter(f).length
  const mostradas = lista.filter((c) => enPeriodo(c.fecha_cita, periodo, hoy))

  const tarjetas = [
    { label: "Citas Hoy", n: cuenta((c) => enPeriodo(c.fecha_cita, "dia", hoy)), icon: Calendar, fondo: "bg-primary/5", color: "text-primary" },
    { label: "Esta Semana", n: cuenta((c) => enPeriodo(c.fecha_cita, "semana", hoy)), icon: CalendarDays, fondo: "bg-blue-500/5", color: "text-blue-500" },
    { label: "Este Mes", n: cuenta((c) => enPeriodo(c.fecha_cita, "mes", hoy)), icon: CalendarRange, fondo: "bg-indigo-500/5", color: "text-indigo-500" },
    { label: "Pendientes", n: cuenta((c) => c.estado === "Pendiente"), icon: Clock, fondo: "bg-amber-500/5", color: "text-amber-500" },
    { label: "Completadas", n: cuenta((c) => c.estado === "Completada"), icon: CheckCircle2, fondo: "bg-emerald-500/5", color: "text-emerald-500" },
    { label: "Canceladas", n: cuenta((c) => c.estado === "Cancelada"), icon: XCircle, fondo: "bg-red-500/5", color: "text-red-500" },
  ]

  const modulos = MODULOS.filter((m) => puede(m.permiso))
  const secciones = [
    { titulo: "Administración del Sistema", items: modulos.filter((m) => m.grupo === "clinica") },
    { titulo: "Configuración", items: modulos.filter((m) => m.grupo !== "clinica") },
  ].filter((s) => s.items.length)

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/20 to-background">
      <PageHeader title={negocio.nombre_comercial} description="SISCA - Sistema de Control" />

      <main className="container mx-auto px-4 py-8">
        {sinPermiso && (
          <p role="alert" className="mb-6 p-3 rounded-md bg-amber-500/10 border border-amber-500/20 text-sm">
            Tu rol no tiene acceso a ese módulo. Si lo necesitas, pídelo al administrador.
          </p>
        )}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">Panel de Control</h2>
          <p className="text-muted-foreground">Bienvenido al sistema de gestión de la clínica</p>
        </div>

        {!modulos.length && (
          <Card><CardContent className="py-8 text-center text-muted-foreground">
            Tu usuario todavía no tiene un rol asignado. Pide al administrador que te asigne uno.
          </CardContent></Card>
        )}

        {citas && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
              {tarjetas.map(({ label, n, icon: Icono, fondo, color }) => (
                <Card key={label} className={`entrar border-border/50 ${fondo}`}>
                  <CardContent className="px-4">
                    <div className="flex items-center justify-between">
                      <Icono className={`w-8 h-8 ${color}`} />
                      <div className="text-right">
                        <div className={`text-2xl font-bold ${color}`} data-testid={label}>{n}</div>
                        <div className="text-xs text-muted-foreground">{label}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="entrar entrar-2 border-border/50 mb-8">
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-primary" /> Resumen de Citas
                    </CardTitle>
                    <CardDescription>Vista rápida de las citas programadas</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg border border-border overflow-hidden">
                      {PERIODOS.map(({ id, label, icon: Icono }) => (
                        <Button key={id} size="sm" variant={periodo === id ? "default" : "ghost"} aria-pressed={periodo === id}
                          onClick={() => setPeriodo(id)} className="rounded-none">
                          <Icono /> {label}
                        </Button>
                      ))}
                    </div>
                    <Button asChild><Link href="/dashboard/citas"><Plus /> Nueva Cita</Link></Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        {periodo !== "dia" && <TableHead className="font-semibold">Fecha</TableHead>}
                        <TableHead className="font-semibold">Hora</TableHead>
                        <TableHead className="font-semibold">Paciente</TableHead>
                        <TableHead className="font-semibold hidden md:table-cell">Tipo Consulta</TableHead>
                        <TableHead className="font-semibold hidden lg:table-cell">Doctor</TableHead>
                        <TableHead className="font-semibold">Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {mostradas.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                            No hay citas programadas para este período
                          </TableCell>
                        </TableRow>
                      ) : mostradas.map((c) => (
                        <TableRow key={c.id}>
                          {periodo !== "dia" && <TableCell className="font-mono text-sm">{formatoFecha(c.fecha_cita)}</TableCell>}
                          <TableCell className="font-mono text-sm">
                            {formatoHora(c.hora_inicio)}{c.hora_fin && ` - ${formatoHora(c.hora_fin)}`}
                          </TableCell>
                          <TableCell className="font-medium">{c.paciente_nombre}</TableCell>
                          <TableCell className="hidden md:table-cell">{c.tipo_consulta}</TableCell>
                          <TableCell className="hidden lg:table-cell">{c.doctor_nombre ?? "-"}</TableCell>
                          <TableCell><EstadoCitaBadge estado={c.estado} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex justify-end mt-4">
                  <Button asChild variant="outline" size="sm"><Link href="/dashboard/citas">Ver todas las citas</Link></Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {secciones.map((s) => (
          <section key={s.titulo} className="mb-8">
            <h3 className="text-xl font-semibold text-foreground mb-4">{s.titulo}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {s.items.map(({ href, titulo, descripcion, icon: Icono, color }) => (
                <Card key={href} className="entrar entrar-3 hover:shadow-lg transition-shadow border-border/50 h-full">
                  <CardHeader>
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 ${color}`}>
                      <Icono className="w-6 h-6" />
                    </div>
                    <CardTitle>{titulo}</CardTitle>
                    <CardDescription>{descripcion}</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto">
                    <Button asChild className="w-full"><Link href={href} aria-label={`Acceder a ${titulo}`}>Acceder</Link></Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ))}

        {estadisticas && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <UserCog className="w-5 h-5 text-primary" /> Roles Predefinidos
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {ROLES_BASE.map(([rol, alcance]) => (
                  <div key={rol} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                    <span className="font-medium">{rol}</span>
                    <span className="text-xs text-muted-foreground">{alcance}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-border/50 lg:col-span-2">
              <CardHeader><CardTitle className="text-lg">Estadísticas del Sistema</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  {([["Usuarios", estadisticas.usuarios, "bg-primary/5 text-primary"],
                     ["Roles", estadisticas.roles, "bg-chart-2/5 text-chart-2"],
                     ["Permisos", estadisticas.permisos, "bg-chart-3/5 text-chart-3"]] as const).map(([label, n, color]) => (
                    <div key={label} className={`text-center p-4 rounded-lg ${color}`}>
                      <div className="text-2xl font-bold">{n}</div>
                      <div className="text-sm text-muted-foreground mt-1">{label}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
