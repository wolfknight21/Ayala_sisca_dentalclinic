"use client"

import { useState } from "react"
import { Loader2, Save, Shield, Trash2 } from "lucide-react"
import { Campo } from "@/components/shared/campo"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { FiltroCodigoNombre } from "@/components/shared/filtro-codigo-nombre"
import { MatrizFunciones } from "@/components/shared/matriz-funciones"
import { Pagina } from "@/components/shared/pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { eliminarRol, guardarRol } from "@/lib/actions/administracion"
import type { Permiso, RolConPermisos } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { contiene } from "@/lib/utils"

const VACIO = { codigo: "", nombre: "", descripcion: "", permisos: [] as string[] }

export function RolesCliente({ roles, permisos }: { roles: RolConPermisos[]; permisos: Permiso[] }) {
  const { pendiente, ejecutar } = useAccion()
  const [filtro, setFiltro] = useState({ codigo: "", nombre: "" })
  const [form, setForm] = useState(VACIO)
  const [actual, setActual] = useState<RolConPermisos | null>(null)
  const [borrar, setBorrar] = useState<RolConPermisos | null>(null)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))

  const nuevo = () => { setForm(VACIO); setActual(null) }
  const editar = (r: RolConPermisos) => {
    setActual(r)
    setForm({ codigo: r.codigo, nombre: r.nombre, descripcion: r.descripcion, permisos: r.permisos })
  }
  const esAdmin = actual?.codigo === "ADM"
  const asignado = (id: string) => esAdmin || form.permisos.includes(id)
  const visibles = roles.filter((r) => contiene(r.codigo, filtro.codigo) && contiene(r.nombre, filtro.nombre))

  return (
    <Pagina titulo="Gestión de Roles" descripcion="Administra roles y permisos del sistema">
      <form className="grid grid-cols-1 lg:grid-cols-2 gap-6" onSubmit={(e) => {
        e.preventDefault()
        ejecutar(() => guardarRol({ id: actual?.id ?? null, ...form }), nuevo)
      }}>
        <div className="space-y-6 min-w-0">
          <FiltroCodigoNombre titulo="Filtros de Búsqueda para Roles" valor={filtro} onCambio={setFiltro} />
          <Card className="entrar border-border/50">
            <CardHeader><CardTitle className="text-lg">Consulta de Roles</CardTitle></CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50"><TableHead>CodRol</TableHead><TableHead>Nombre</TableHead><TableHead>Descripción</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibles.length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="text-center py-8 text-muted-foreground">No se encontraron roles</TableCell></TableRow>
                    ) : visibles.map((r) => (
                      <TableRow key={r.id} tabIndex={0} onClick={() => editar(r)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); editar(r) } }}
                        className={`cursor-pointer hover:bg-muted/30 ${actual?.id === r.id ? "bg-primary/10" : ""}`}>
                        <TableCell className="font-medium">{r.codigo}</TableCell>
                        <TableCell>{r.nombre}</TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-normal">{r.descripcion}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center gap-3 mt-4">
                <Button type="button" variant="destructive" size="sm" disabled={!actual || actual.sistema || pendiente} onClick={() => setBorrar(actual)}>
                  <Trash2 /> Eliminar
                </Button>
                <span className="text-sm text-muted-foreground">
                  {actual?.sistema ? "Los roles predefinidos no se pueden eliminar." : "Selecciona un rol de la lista para editarlo."}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="entrar entrar-2 border-border/50">
            <CardHeader><CardTitle className="text-lg">Información del Rol</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Campo etiqueta="Código *" required placeholder="Código del rol" maxLength={20} valor={form.codigo}
                onCambio={actual?.sistema ? undefined : (v) => poner({ codigo: v.toUpperCase() })} />
              <Campo etiqueta="Nombre *" required placeholder="Nombre del rol" valor={form.nombre} onCambio={(v) => poner({ nombre: v })} />
              <Campo etiqueta="Descripción" placeholder="Descripción del rol" valor={form.descripcion} onCambio={(v) => poner({ descripcion: v })} />
              <div className="flex flex-wrap gap-3 pt-2">
                <Button type="button" onClick={nuevo} variant="outline" className="flex-1"><Shield /> Nuevo Rol</Button>
                <Button disabled={pendiente} className="flex-1">{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar</Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="entrar entrar-3 border-border/50 self-start min-w-0">
          <CardHeader>
            <CardTitle className="text-lg">Permisos Asignados al Rol</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {esAdmin ? "Este rol siempre tiene acceso total" : "Selecciona los permisos que tendrá este rol"}
            </p>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Código</TableHead><TableHead>Nombre</TableHead>
                    <TableHead className="hidden sm:table-cell">Descripción</TableHead><TableHead className="text-center">Asignar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {permisos.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.codigo}</TableCell>
                      <TableCell className="font-medium">{p.nombre} {!p.activo && <Badge variant="secondary">Inactivo</Badge>}</TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground whitespace-normal">{p.descripcion}</TableCell>
                      <TableCell className="text-center">
                        <Checkbox aria-label={`Asignar ${p.nombre}`} checked={asignado(p.id)} disabled={esAdmin}
                          onCheckedChange={(v) => poner({ permisos: v ? [...form.permisos, p.id] : form.permisos.filter((x) => x !== p.id) })} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-4 p-4 bg-secondary/30 rounded-lg text-sm font-medium">
              Permisos seleccionados: {permisos.filter((p) => asignado(p.id)).length} de {permisos.length}
            </p>
          </CardContent>
        </Card>
      </form>

      <Card className="entrar entrar-3 border-border/50 mt-6">
        <CardHeader>
          <CardTitle className="text-lg">Matriz de Funciones por Rol</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">Compara lo que puede hacer cada rol. Para cambiarlo, selecciona el rol arriba y marca sus permisos.</p>
        </CardHeader>
        <CardContent><MatrizFunciones roles={roles} permisos={permisos} /></CardContent>
      </Card>

      <ConfirmarEliminacion abierto={!!borrar} que={`el rol ${borrar?.nombre}`} onCancelar={() => setBorrar(null)}
        onConfirmar={() => { const r = borrar!; setBorrar(null); ejecutar(() => eliminarRol(r.id), nuevo) }} />
    </Pagina>
  )
}
