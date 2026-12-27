"use client"

import { useState } from "react"
import { Calendar, CalendarDays, CalendarRange, Clock, Download, Eraser, Loader2, Plus, Save, Search, Trash2 } from "lucide-react"
import { useSesion } from "@/components/dashboard/contexto"
import { Campo, Selector } from "@/components/shared/campo"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { EstadoCitaBadge } from "@/components/shared/estado-cita"
import { Pagina } from "@/components/shared/pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { eliminarCita, guardarCita } from "@/lib/actions/clinica"
import { enPeriodo, formatoFecha, formatoHora, type Periodo } from "@/lib/fechas"
import { ESTADOS_CITA, TIPOS_CONSULTA, type Cita, type Doctor, type EstadoCita, type Paciente } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { contiene, descargarCsv } from "@/lib/utils"

const PESTANAS = [
  { id: "todas", label: "Todas", icon: CalendarRange },
  { id: "dia", label: "Hoy", icon: Calendar },
  { id: "semana", label: "Semana", icon: CalendarDays },
  { id: "mes", label: "Mes", icon: CalendarRange },
  { id: "Pendiente", label: "Pendientes", icon: Clock },
  { id: "Confirmada", label: "Confirmadas", icon: Clock },
  { id: "Completada", label: "Completadas", icon: Clock },
] as const

const SIN_DOCTOR = "ninguno"
const opciones = (lista: readonly string[]) => lista.map((v) => ({ value: v, label: v }))
const FILTROS = { paciente: "", tipo: "todos", doctor: "todos" }

export function CitasCliente({ citas, doctores, pacientes, hoy }: {
  citas: Cita[]; doctores: Doctor[]; pacientes: Paciente[]; hoy: string
}) {
  const { puede } = useSesion()
  const { pendiente, ejecutar } = useAccion()
  const vacio = {
    fecha: hoy, inicio: "", fin: "", paciente: "", telefono: "", tipo: "", doctor: SIN_DOCTOR,
    estado: "Pendiente" as EstadoCita,
  }
  const [form, setForm] = useState(vacio)
  const [editando, setEditando] = useState<Cita | null>(null)
  const [borrar, setBorrar] = useState<Cita | null>(null)
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]["id"]>("todas")
  const [filtros, setFiltros] = useState(FILTROS)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))

  const nueva = () => { setForm(vacio); setEditando(null) }

  const editar = (c: Cita) => {
    setEditando(c)
    setForm({
      fecha: c.fecha_cita, inicio: formatoHora(c.hora_inicio), fin: c.hora_fin ? formatoHora(c.hora_fin) : "",
      paciente: c.paciente_nombre, telefono: c.telefono ?? "", tipo: c.tipo_consulta,
      doctor: c.doctor_id ?? SIN_DOCTOR, estado: c.estado,
    })
  }

  const cambiarPaciente = (nombre: string) => {
    // Al elegir un paciente registrado se completa su teléfono.
    const p = pacientes.filter((x) => x.nombre === nombre)
    poner({ paciente: nombre, ...(p.length === 1 && p[0].telefono && !form.telefono ? { telefono: p[0].telefono } : {}) })
  }

  const guardar = () => {
    const doctor = form.doctor === SIN_DOCTOR ? null : form.doctor
    const sinCambioDoctor = editando && doctor === editando.doctor_id
    ejecutar(() => guardarCita({
      id: editando?.id ?? null, fecha_cita: form.fecha, hora_inicio: form.inicio, hora_fin: form.fin,
      paciente_nombre: form.paciente, telefono: form.telefono, estado: form.estado,
      tipo_consulta: form.tipo as (typeof TIPOS_CONSULTA)[number],
      ...(sinCambioDoctor ? {} : { doctor_id: doctor }),
    }), nueva)
  }

  // Un doctor bloqueado o sin rol sigue visible en las citas que ya tenía.
  const doctoresFormulario = [
    { value: SIN_DOCTOR, label: editando && !editando.doctor_id && editando.doctor_nombre ? editando.doctor_nombre : "Sin asignar" },
    ...doctores.map((d) => ({ value: d.id, label: d.nombre })),
    ...(editando?.doctor_id && !doctores.some((d) => d.id === editando.doctor_id)
      ? [{ value: editando.doctor_id, label: editando.doctor_nombre ?? "Doctor anterior" }] : []),
  ]

  const visibles = citas.filter((c) => {
    if (filtros.paciente && !contiene(c.paciente_nombre, filtros.paciente)) return false
    if (filtros.tipo !== "todos" && c.tipo_consulta !== filtros.tipo) return false
    if (filtros.doctor !== "todos" && c.doctor_id !== filtros.doctor) return false
    if (pestana === "todas") return true
    if (["dia", "semana", "mes"].includes(pestana)) return enPeriodo(c.fecha_cita, pestana as Periodo, hoy)
    return c.estado === pestana
  })

  const exportar = () => descargarCsv(`citas-${hoy}`,
    ["No. Cita", "Fecha", "Inicio", "Fin", "Paciente", "Teléfono", "Tipo", "Doctor", "Estado"],
    visibles.map((c) => [c.no_cita, formatoFecha(c.fecha_cita), formatoHora(c.hora_inicio), c.hora_fin && formatoHora(c.hora_fin),
      c.paciente_nombre, c.telefono, c.tipo_consulta, c.doctor_nombre, c.estado]))

  return (
    <Pagina titulo="Gestión de Citas" descripcion="Agendar y administrar citas de pacientes">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="entrar lg:col-span-2 border-border/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              {editando ? "Editar Cita" : "Nueva Cita"}
              {editando && <Badge variant="outline" className="ml-2">{editando.no_cita}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => { e.preventDefault(); guardar() }}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Campo etiqueta="No. Cita" valor={editando?.no_cita ?? "Automático"} />
                <Campo etiqueta="Fecha Cita *" type="date" required valor={form.fecha} onCambio={(v) => poner({ fecha: v })} />
                <Campo etiqueta="Hora Inicio *" type="time" required valor={form.inicio} onCambio={(v) => poner({ inicio: v })} />
                <Campo etiqueta="Hora Fin" type="time" valor={form.fin} onCambio={(v) => poner({ fin: v })} />
                <Campo etiqueta="Paciente *" required list="pacientes" autoComplete="off" placeholder="Nombre del paciente"
                  valor={form.paciente} onCambio={cambiarPaciente} />
                <datalist id="pacientes">
                  {pacientes.map((p) => <option key={p.id} value={p.nombre}>{p.telefono}</option>)}
                </datalist>
                <Selector etiqueta="Tipo Consulta *" valor={form.tipo} onCambio={(v) => poner({ tipo: v })} opciones={opciones(TIPOS_CONSULTA)} />
                <Selector etiqueta="Doctor Asignado" valor={form.doctor} onCambio={(v) => poner({ doctor: v })} opciones={doctoresFormulario} />
                <Campo etiqueta="Teléfono" type="tel" placeholder="5555-0000" valor={form.telefono} onCambio={(v) => poner({ telefono: v })} />
                <Selector etiqueta="Estado" valor={form.estado} onCambio={(v) => poner({ estado: v as EstadoCita })} opciones={opciones(ESTADOS_CITA)} />
              </div>
              {doctores.length === 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Para asignar doctores, crea usuarios con el rol Odontólogos.
                </p>
              )}
              <div className="flex flex-wrap gap-3 mt-6">
                <Button type="button" onClick={nueva} variant="outline"><Plus /> Nueva Cita</Button>
                <Button disabled={pendiente}>{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar</Button>
                {editando && puede("P013") && (
                  <Button type="button" variant="destructive" disabled={pendiente} onClick={() => setBorrar(editando)}>
                    <Trash2 /> Eliminar
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="entrar entrar-2 border-border/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Search className="w-5 h-5 text-primary" /> Filtros de Búsqueda
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Campo etiqueta="Buscar por paciente" placeholder="Buscar paciente..." valor={filtros.paciente}
              onCambio={(v) => setFiltros({ ...filtros, paciente: v })} />
            <Selector etiqueta="Filtrar por tipo" valor={filtros.tipo} onCambio={(v) => setFiltros({ ...filtros, tipo: v })}
              opciones={[{ value: "todos", label: "Todos" }, ...opciones(TIPOS_CONSULTA)]} />
            <Selector etiqueta="Filtrar por doctor" valor={filtros.doctor} onCambio={(v) => setFiltros({ ...filtros, doctor: v })}
              opciones={[{ value: "todos", label: "Todos" }, ...doctores.map((d) => ({ value: d.id, label: d.nombre }))]} />
            <Button onClick={() => { setFiltros(FILTROS); setPestana("todas") }} variant="outline" className="w-full">
              <Eraser /> Limpiar
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="entrar entrar-3 border-border/50">
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <CardTitle className="text-xl">Consulta de Citas</CardTitle>
            <div className="flex flex-wrap gap-2">
              {PESTANAS.map(({ id, label, icon: Icono }) => (
                <Button key={id} variant={pestana === id ? "default" : "outline"} size="sm" aria-pressed={pestana === id}
                  onClick={() => setPestana(id)} className="text-xs">
                  <Icono /> {label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-semibold">Fecha</TableHead>
                  <TableHead className="font-semibold">Hora</TableHead>
                  <TableHead className="font-semibold">Paciente</TableHead>
                  <TableHead className="font-semibold hidden md:table-cell">Tipo Consulta</TableHead>
                  <TableHead className="font-semibold hidden lg:table-cell">Doctor</TableHead>
                  <TableHead className="font-semibold hidden lg:table-cell">Teléfono</TableHead>
                  <TableHead className="font-semibold">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      {citas.length ? "No se encontraron citas con esos filtros" : "Todavía no hay citas registradas"}
                    </TableCell>
                  </TableRow>
                ) : visibles.map((c) => (
                  <TableRow key={c.id} tabIndex={0} onClick={() => editar(c)}
                    onKeyDown={(e) => e.key === "Enter" && editar(c)}
                    className={`cursor-pointer hover:bg-muted/50 ${editando?.id === c.id ? "bg-primary/10" : ""}`}>
                    <TableCell className="font-mono text-sm">{formatoFecha(c.fecha_cita)}</TableCell>
                    <TableCell className="font-mono text-sm">
                      {formatoHora(c.hora_inicio)}{c.hora_fin && ` - ${formatoHora(c.hora_fin)}`}
                    </TableCell>
                    <TableCell className="font-medium">{c.paciente_nombre}</TableCell>
                    <TableCell className="hidden md:table-cell">{c.tipo_consulta}</TableCell>
                    <TableCell className="hidden lg:table-cell">{c.doctor_nombre ?? "-"}</TableCell>
                    <TableCell className="hidden lg:table-cell">{c.telefono ?? "-"}</TableCell>
                    <TableCell><EstadoCitaBadge estado={c.estado} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex justify-between items-center mt-4 text-sm text-muted-foreground">
            <span>Mostrando {visibles.length} de {citas.length} citas</span>
            <Button variant="outline" size="sm" onClick={exportar} disabled={!visibles.length}><Download /> Exportar a Excel (CSV)</Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmarEliminacion abierto={!!borrar} que={`la cita ${borrar?.no_cita} de ${borrar?.paciente_nombre}`}
        onCancelar={() => setBorrar(null)}
        onConfirmar={() => { const c = borrar!; setBorrar(null); ejecutar(() => eliminarCita(c.id), nueva) }} />
    </Pagina>
  )
}
