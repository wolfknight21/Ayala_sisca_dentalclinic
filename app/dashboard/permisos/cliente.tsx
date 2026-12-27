"use client"

import { useState } from "react"
import { Key, Loader2, Save, Trash2 } from "lucide-react"
import { Campo } from "@/components/shared/campo"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { FiltroCodigoNombre } from "@/components/shared/filtro-codigo-nombre"
import { Pagina } from "@/components/shared/pagina"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { eliminarPermiso, guardarPermiso } from "@/lib/actions/administracion"
import type { Permiso } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { contiene } from "@/lib/utils"

const VACIO = { codigo: "", nombre: "", descripcion: "", activo: true }

export function PermisosCliente({ permisos }: { permisos: Permiso[] }) {
  const { pendiente, ejecutar } = useAccion()
  const [filtro, setFiltro] = useState({ codigo: "", nombre: "" })
  const [form, setForm] = useState(VACIO)
  const [actual, setActual] = useState<Permiso | null>(null)
  const [borrar, setBorrar] = useState<Permiso | null>(null)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))

  const nuevo = () => { setForm(VACIO); setActual(null) }
  const editar = (p: Permiso) => {
    setActual(p)
    setForm({ codigo: p.codigo, nombre: p.nombre, descripcion: p.descripcion, activo: p.activo })
  }
  const visibles = permisos.filter((p) => contiene(p.codigo, filtro.codigo) && contiene(p.nombre, filtro.nombre))

  return (
    <Pagina titulo="Gestión de Permisos" descripcion="Consulta y administra permisos del sistema">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6">
        <Card className="entrar border-border/50 self-start min-w-0">
          <CardHeader><CardTitle className="text-lg">Consulta Permisos</CardTitle></CardHeader>
          <CardContent>
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>CodPermiso</TableHead><TableHead>Nombre</TableHead>
                    <TableHead className="hidden sm:table-cell">Descripción</TableHead><TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibles.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No se encontraron permisos</TableCell></TableRow>
                  ) : visibles.map((p) => (
                    <TableRow key={p.id} tabIndex={0} onClick={() => editar(p)} onKeyDown={(e) => e.key === "Enter" && editar(p)}
                      className={`cursor-pointer hover:bg-muted/30 ${actual?.id === p.id ? "bg-primary/10" : ""}`}>
                      <TableCell className="font-medium">{p.codigo}</TableCell>
                      <TableCell className="font-medium">{p.nombre}</TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground whitespace-normal">{p.descripcion}</TableCell>
                      <TableCell>
                        <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${p.activo ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                          {p.activo ? "Activo" : "Inactivo"}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center gap-3 mt-4">
              <Button variant="destructive" size="sm" disabled={!actual || actual.sistema || pendiente} onClick={() => setBorrar(actual)}>
                <Trash2 /> Eliminar
              </Button>
              <span className="text-sm text-muted-foreground">
                {actual?.sistema ? "Los permisos del sistema se pueden desactivar, no eliminar." : "Selecciona un permiso de la lista para editarlo."}
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <FiltroCodigoNombre titulo="Filtros de Búsqueda para Permisos" valor={filtro} onCambio={setFiltro} />
          <Card className="entrar entrar-2 border-border/50">
            <CardHeader><CardTitle className="text-lg">{actual ? `Editar Permiso ${actual.codigo}` : "Nuevo Permiso"}</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={(e) => {
                e.preventDefault()
                ejecutar(() => guardarPermiso({ id: actual?.id ?? null, ...form }), nuevo)
              }}>
                <Campo etiqueta="Código *" required placeholder="Código del permiso" maxLength={20} valor={form.codigo}
                  onCambio={actual?.sistema ? undefined : (v) => poner({ codigo: v.toUpperCase() })} />
                <Campo etiqueta="Nombre *" required placeholder="Nombre del permiso" valor={form.nombre} onCambio={(v) => poner({ nombre: v })} />
                <Campo etiqueta="Descripción" placeholder="Descripción del permiso" valor={form.descripcion} onCambio={(v) => poner({ descripcion: v })} />
                <div className="flex items-center gap-2">
                  <Checkbox id="activo" checked={form.activo} onCheckedChange={(v) => poner({ activo: v === true })} />
                  <Label htmlFor="activo" className="cursor-pointer">Activo</Label>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Button type="button" onClick={nuevo} variant="outline" className="flex-1"><Key /> Nuevo Permiso</Button>
                  <Button disabled={pendiente} className="flex-1">{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmarEliminacion abierto={!!borrar} que={`el permiso ${borrar?.nombre}`} onCancelar={() => setBorrar(null)}
        onConfirmar={() => { const p = borrar!; setBorrar(null); ejecutar(() => eliminarPermiso(p.id), nuevo) }} />
    </Pagina>
  )
}
