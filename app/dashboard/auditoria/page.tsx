"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Modulo } from "@/components/dashboard/modulo"
import { Pagina } from "@/components/shared/pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EVENTOS_POR_PAGINA, obtenerAuditoria } from "@/lib/datos"
import { formatoFechaHora } from "@/lib/fechas"
import type { EventoAuditoria } from "@/lib/types"

const MODULOS: Record<string, string> = {
  appointments: "Citas", patients: "Pacientes", clinical_records: "Expedientes", tooth_conditions: "Odontograma",
  treatments: "Tratamientos", clinical_images: "Imágenes", profiles: "Usuarios", user_roles: "Roles de usuario", roles: "Roles",
  role_permissions: "Permisos de rol", permissions: "Permisos", business_settings: "Configuración",
  respaldo: "Copias de seguridad",
}
const ACCIONES: Record<string, string> = { CREAR: "Creó", EDITAR: "Editó", ELIMINAR: "Eliminó", CONTRASEÑA: "Cambió contraseña",
  RESPALDAR: "Descargó copia", RESTAURAR: "Restauró copia",
}
const OCULTOS = new Set(["id", "created_at", "updated_at", "patient_id", "record_id", "doctor_id", "user_id", "role_id", "permission_id", "sistema", "ruta"])

const mostrar = (v: unknown) =>
  v === null || v === undefined || v === "" ? "vacío"
    : typeof v === "boolean" ? (v ? "sí" : "no")
    : typeof v === "object" ? Object.entries(v).filter(([, x]) => x).map(([k]) => k).join(", ") || "ninguno"
    : String(v)

function detalle({ datos_anteriores: a, datos_nuevos: n }: EventoAuditoria): string[] {
  const claves = Object.keys({ ...a, ...n }).filter((k) => !OCULTOS.has(k))
  if (a && n) {
    return claves.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(n[k])).map((k) => `${k}: ${mostrar(a[k])} → ${mostrar(n[k])}`)
  }
  const datos = n ?? a
  return datos ? claves.filter((k) => datos[k] !== null && datos[k] !== "").map((k) => `${k}: ${mostrar(datos[k])}`) : []
}

const claseSelect = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"

type Filtros = { modulo: string; accion: string; usuario: string }

export default function Page() {
  const q = useSearchParams()
  const p: Filtros = { modulo: q.get("modulo") ?? "", accion: q.get("accion") ?? "", usuario: q.get("usuario") ?? "" }
  const pagina = Math.max(1, Math.trunc(Number(q.get("pagina"))) || 1)
  const clave = q.toString()
  return (
    <Modulo permiso="P014" clave={clave} cargar={() => obtenerAuditoria({ ...p, pagina })}>
      {({ eventos, total }) => <Auditoria key={clave} p={p} pagina={pagina} eventos={eventos} total={total} />}
    </Modulo>
  )
}

function Auditoria({ p, pagina, eventos, total }: { p: Filtros; pagina: number; eventos: EventoAuditoria[]; total: number }) {
  const router = useRouter()
  const paginas = Math.max(1, Math.ceil(total / EVENTOS_POR_PAGINA))
  const enlace = (n: number, filtros = p) => {
    const q = new URLSearchParams({ pagina: String(n) })
    for (const k of ["modulo", "accion", "usuario"] as const) if (filtros[k]) q.set(k, filtros[k])
    return `/dashboard/auditoria?${q}`
  }

  return (
    <Pagina titulo="Historial y Auditoría" descripcion="Registro de cambios hechos por los usuarios">
      <Card className="border-border/50 mb-6">
        <CardContent>
          <form className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end" onSubmit={(e) => {
            e.preventDefault()
            router.push(enlace(1, Object.fromEntries(new FormData(e.currentTarget)) as Filtros))
          }}>
            <div className="space-y-2">
              <Label htmlFor="modulo">Módulo</Label>
              <select id="modulo" name="modulo" defaultValue={p.modulo} className={claseSelect}>
                <option value="">Todos</option>
                {Object.entries(MODULOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="accion">Acción</Label>
              <select id="accion" name="accion" defaultValue={p.accion} className={claseSelect}>
                <option value="">Todas</option>
                {Object.entries(ACCIONES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="usuario">Correo del usuario</Label>
              <Input id="usuario" name="usuario" defaultValue={p.usuario} />
            </div>
            <div className="flex gap-2">
              <Button className="flex-1">Buscar</Button>
              <Button asChild variant="outline" className="flex-1"><Link href="/dashboard/auditoria">Limpiar</Link></Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border/50">
        <CardHeader><CardTitle className="text-lg">Cambios registrados ({total})</CardTitle></CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Fecha y hora</TableHead><TableHead>Usuario</TableHead><TableHead>Acción</TableHead>
                  <TableHead>Módulo</TableHead><TableHead>Registro</TableHead><TableHead>Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {eventos.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">No hay cambios registrados</TableCell></TableRow>
                ) : eventos.map((e) => {
                  const lineas = detalle(e)
                  return (
                    <TableRow key={e.id} className="align-top">
                      <TableCell className="whitespace-nowrap">{formatoFechaHora(e.created_at)}</TableCell>
                      <TableCell>{e.usuario_email ?? "Sistema"}</TableCell>
                      <TableCell><Badge variant={e.accion === "ELIMINAR" ? "destructive" : "secondary"}>{ACCIONES[e.accion] ?? e.accion}</Badge></TableCell>
                      <TableCell>{MODULOS[e.tabla] ?? e.tabla}</TableCell>
                      <TableCell>{e.registro_codigo ?? "-"}</TableCell>
                      <TableCell className="whitespace-normal min-w-56">
                        {lineas.length > 0 && (
                          <details>
                            <summary className="cursor-pointer text-accent">Ver {lineas.length} {lineas.length === 1 ? "dato" : "datos"}</summary>
                            <ul className="mt-2 space-y-1 text-xs text-muted-foreground break-words">{lineas.map((l) => <li key={l}>{l}</li>)}</ul>
                          </details>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
            <span>Página {pagina} de {paginas}</span>
            <div className="flex gap-2">
              {pagina > 1 && <Button asChild variant="outline" size="sm"><Link href={enlace(pagina - 1)}>Anterior</Link></Button>}
              {pagina < paginas && <Button asChild variant="outline" size="sm"><Link href={enlace(pagina + 1)}>Siguiente</Link></Button>}
            </div>
          </div>
        </CardContent>
      </Card>
    </Pagina>
  )
}
