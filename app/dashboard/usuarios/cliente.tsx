"use client"

import { useState } from "react"
import { Loader2, Save, Trash2, UserPlus } from "lucide-react"
import { useSesion } from "@/components/dashboard/contexto"
import { Campo } from "@/components/shared/campo"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { FiltroCodigoNombre } from "@/components/shared/filtro-codigo-nombre"
import { Pagina } from "@/components/shared/pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { eliminarUsuario, guardarUsuario } from "@/lib/actions/administracion"
import type { Rol, Usuario } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { contiene } from "@/lib/utils"

const VACIO = {
  nombre: "", apellido: "", telefono: "", email: "", direccion: "", usuario: "", contrasena: "",
  bloqueado: false, roles: [] as string[],
}

export function UsuariosCliente({ usuarios, roles }: { usuarios: Usuario[]; roles: Rol[] }) {
  const { sesion } = useSesion()
  const { pendiente, ejecutar } = useAccion()
  const [filtro, setFiltro] = useState({ codigo: "", nombre: "" })
  const [form, setForm] = useState(VACIO)
  const [actual, setActual] = useState<Usuario | null>(null)
  const [borrar, setBorrar] = useState<Usuario | null>(null)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))

  const nuevo = () => { setForm(VACIO); setActual(null) }
  const editar = (u: Usuario) => {
    setActual(u)
    setForm({
      nombre: u.nombre, apellido: u.apellido, telefono: u.telefono ?? "", email: u.email, direccion: u.direccion ?? "",
      usuario: u.usuario ?? "", contrasena: "", bloqueado: u.bloqueado, roles: u.roles,
    })
  }
  const visibles = usuarios.filter((u) => contiene(u.codigo, filtro.codigo) && contiene(`${u.nombre} ${u.apellido}`, filtro.nombre))
  const nombreRol = (id: string) => roles.find((r) => r.id === id)?.nombre

  return (
    <Pagina titulo="Gestión de Usuarios" descripcion="Consulta y administra usuarios del sistema">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6 min-w-0">
          <FiltroCodigoNombre titulo="Filtros de Búsqueda para Usuarios" valor={filtro} onCambio={setFiltro} />
          <Card className="entrar border-border/50">
            <CardHeader><CardTitle className="text-lg">Consulta Usuarios</CardTitle></CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>CodUsuario</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Roles</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibles.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No se encontraron usuarios</TableCell></TableRow>
                    ) : visibles.map((u) => (
                      <TableRow key={u.id} tabIndex={0} onClick={() => editar(u)} onKeyDown={(e) => e.key === "Enter" && editar(u)}
                        className={`cursor-pointer hover:bg-muted/30 ${actual?.id === u.id ? "bg-primary/10" : ""}`}>
                        <TableCell className="font-medium">{u.codigo}</TableCell>
                        <TableCell>
                          {u.nombre} {u.apellido} {u.bloqueado && <Badge variant="destructive">Bloqueado</Badge>}
                        </TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-normal">
                          {u.roles.map(nombreRol).filter(Boolean).join(", ") || "Sin rol"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center gap-3 mt-4">
                <Button variant="destructive" size="sm" disabled={!actual || actual.id === sesion.id || pendiente} onClick={() => setBorrar(actual)}>
                  <Trash2 /> Eliminar
                </Button>
                <span className="text-sm text-muted-foreground">Selecciona un usuario de la lista para editarlo.</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <form className="space-y-6" autoComplete="off" onSubmit={(e) => {
          e.preventDefault()
          ejecutar(() => guardarUsuario({ id: actual?.id ?? null, ...form }), nuevo)
        }}>
          <Card className="entrar entrar-2 border-border/50">
            <CardHeader><CardTitle className="text-lg">{actual ? `Editar Usuario ${actual.codigo}` : "Nuevo Usuario"}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Campo etiqueta="Código" valor={actual?.codigo ?? "Automático"} />
                <Campo etiqueta="Usuario" valor={form.usuario} onCambio={(v) => poner({ usuario: v })} />
                <Campo etiqueta="Nombre *" required valor={form.nombre} onCambio={(v) => poner({ nombre: v })} />
                <Campo etiqueta="Apellido *" required valor={form.apellido} onCambio={(v) => poner({ apellido: v })} />
              </div>
              <Campo etiqueta="Teléfono" type="tel" valor={form.telefono} onCambio={(v) => poner({ telefono: v })} />
              <Campo etiqueta="Email *" type="email" required valor={form.email} onCambio={(v) => poner({ email: v })} />
              <Campo etiqueta="Dirección" valor={form.direccion} onCambio={(v) => poner({ direccion: v })} />
              <Campo etiqueta={actual ? "Contraseña nueva" : "Contraseña *"} type="password" autoComplete="new-password" minLength={8}
                required={!actual} placeholder={actual ? "Déjala vacía para no cambiarla" : "Mínimo 8 caracteres"}
                valor={form.contrasena} onCambio={(v) => poner({ contrasena: v })} />
              <div className="flex items-center gap-2">
                <Checkbox id="bloqueado" checked={form.bloqueado} disabled={actual?.id === sesion.id} onCheckedChange={(v) => poner({ bloqueado: v === true })} />
                <Label htmlFor="bloqueado" className="cursor-pointer">Bloqueado</Label>
              </div>
              <p className="text-xs text-muted-foreground">La persona inicia sesión con su email y contraseña.</p>
            </CardContent>
          </Card>

          <Card className="entrar entrar-3 border-border/50">
            <CardHeader><CardTitle className="text-lg">Roles Asignados por Usuario</CardTitle></CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>CodRol</TableHead><TableHead>Nombre</TableHead><TableHead className="text-center">Seleccionar</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {roles.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.codigo}</TableCell>
                        <TableCell>{r.nombre}</TableCell>
                        <TableCell className="text-center">
                          <Checkbox aria-label={`Rol ${r.nombre}`} checked={form.roles.includes(r.id)}
                            onCheckedChange={(v) => poner({ roles: v ? [...form.roles, r.id] : form.roles.filter((x) => x !== r.id) })} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex flex-wrap gap-3 mt-4">
                <Button type="button" onClick={nuevo} variant="outline" className="flex-1"><UserPlus /> Nuevo Usuario</Button>
                <Button disabled={pendiente} className="flex-1">{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar</Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>

      <ConfirmarEliminacion abierto={!!borrar} que={`al usuario ${borrar?.nombre} ${borrar?.apellido}`} onCancelar={() => setBorrar(null)}
        onConfirmar={() => { const u = borrar!; setBorrar(null); ejecutar(() => eliminarUsuario(u.id), nuevo) }} />
    </Pagina>
  )
}
