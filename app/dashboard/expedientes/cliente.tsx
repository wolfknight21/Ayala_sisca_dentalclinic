"use client"

import { useId, useRef, useState } from "react"
import { Download, Edit, Eye, FileText, FileDown, Loader2, Plus, Printer, Save, Search, Trash2, User } from "lucide-react"
import { toast } from "sonner"
import { useSesion } from "@/components/dashboard/contexto"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { Pagina } from "@/components/shared/pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { eliminarExpediente, guardarExpediente } from "@/lib/actions/clinica"
import { fechaClinica, formatoFecha } from "@/lib/fechas"
import { fichaPdf, imprimirPdf } from "@/lib/pdf"
import {
  HISTORIA_MEDICA, HISTORIA_ODONTOLOGICA, OCLUSIONES,
  type Cita, type CondicionPieza, type Doctor, type Expediente, type PiezaMarcada, type Tratamiento,
} from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { contiene, descargarCsv } from "@/lib/utils"
import { ConditionDialog, CONDICIONES, nombreCondicion, Odontogram } from "./odontograma"

const VACIO = {
  no_cita: "", paciente: "", edad: "", sexo: "Masculino" as "Masculino" | "Femenino", telefono: "", nombre_medico: "",
  motivo_consulta: "", historia_medica: {} as Record<string, boolean>, historia_odontologica: {} as Record<string, boolean>,
  dolor_dentario: "", otras: "", evaluacion_oclusion: "normoclusion" as (typeof OCLUSIONES)[number]["value"], observaciones: "",
}

const COLOR_TEXTO: Record<CondicionPieza, string> = {
  normal: "", caries: "bg-red-600", extraccion: "bg-gray-500", tratamiento: "bg-blue-600", corona: "bg-amber-700", puente: "bg-emerald-700",
}

function CampoFicha({ etiqueta, area, ...props }: { etiqueta: string; area?: boolean } & React.ComponentProps<"input"> & { valor?: never }) {
  const id = useId()
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">{etiqueta}</Label>
      {area
        ? <Textarea id={id} className="text-sm min-h-[60px]" {...(props as unknown as React.ComponentProps<"textarea">)} />
        : <Input id={id} className="h-8 text-sm" {...props} />}
    </div>
  )
}

function Casillas({ items, valores, disabled, onCambio, prefijo }: {
  items: readonly { key: string; label: string }[]; valores: Record<string, boolean>; disabled: boolean
  onCambio: (key: string, v: boolean) => void; prefijo: string
}) {
  return (
    <div className="grid grid-cols-2 gap-2 text-sm">
      {items.map(({ key, label }) => (
        <div key={key} className="flex items-center gap-2">
          <Checkbox id={`${prefijo}-${key}`} checked={valores[key] ?? false} disabled={disabled}
            onCheckedChange={(v) => onCambio(key, v === true)} />
          <Label htmlFor={`${prefijo}-${key}`} className="text-xs cursor-pointer">{label}</Label>
        </div>
      ))}
    </div>
  )
}

export function ExpedientesCliente({ expedientes, citas, doctores, tratamientos }: {
  expedientes: Expediente[]; citas: Cita[]; doctores: Doctor[]; tratamientos: Tratamiento[] | null
}) {
  const { puede, negocio } = useSesion()
  const { pendiente, ejecutar } = useAccion()
  const puedeEditar = puede("P008") && puede("P005")
  const arriba = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState(VACIO)
  const [piezas, setPiezas] = useState<PiezaMarcada[]>([])
  const [actual, setActual] = useState<Expediente | null>(null)
  const [activo, setActivo] = useState(false)
  const [pieza, setPieza] = useState<number | null>(null)
  const [busqueda, setBusqueda] = useState("")
  const [borrar, setBorrar] = useState<Expediente | null>(null)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))
  const bloqueado = !activo || !puedeEditar

  const limpiar = (editable: boolean) => {
    setForm(VACIO); setPiezas([]); setActual(null); setActivo(editable)
  }

  const abrir = (e: Expediente) => {
    setForm({
      no_cita: e.no_cita ?? "", paciente: e.paciente.nombre, edad: e.paciente.edad?.toString() ?? "",
      sexo: e.paciente.sexo === "Femenino" ? "Femenino" : "Masculino", telefono: e.paciente.telefono ?? "",
      nombre_medico: e.nombre_medico ?? "", motivo_consulta: e.motivo_consulta ?? "",
      historia_medica: e.historia_medica, historia_odontologica: e.historia_odontologica,
      dolor_dentario: e.dolor_dentario ?? "", otras: e.otras ?? "",
      evaluacion_oclusion: e.evaluacion_oclusion as typeof VACIO.evaluacion_oclusion, observaciones: e.observaciones ?? "",
    })
    setPiezas(e.odontograma); setActual(e); setActivo(true)
    arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  // Al escribir el número de una cita se completan los datos que sigan vacíos.
  const cambiarCita = (valor: string) => {
    const numero = valor.toUpperCase()
    const c = citas.find((x) => x.no_cita === numero)
    setForm((f) => ({
      ...f, no_cita: numero,
      ...(c && {
        paciente: f.paciente || c.paciente_nombre, telefono: f.telefono || (c.telefono ?? ""),
        nombre_medico: f.nombre_medico || (c.doctor_nombre ?? ""), motivo_consulta: f.motivo_consulta || c.tipo_consulta,
      }),
    }))
  }

  const marcar = (condition: CondicionPieza) => {
    if (pieza === null) return
    const otras = piezas.filter((p) => p.id !== pieza)
    setPiezas(condition === "normal" ? otras : [...otras, { id: pieza, condition }].sort((a, b) => a.id - b.id))
  }

  const guardar = () => ejecutar(() => guardarExpediente({
    ...form, id: actual?.id ?? null, edad: form.edad === "" ? null : Number(form.edad),
    odontograma: piezas as { id: number; condition: Exclude<CondicionPieza, "normal"> }[],
  }), () => limpiar(false))

  // Siempre usa la ficha guardada, no los cambios sin guardar del formulario.
  const generarPdf = async (e: Expediente, accion: "descargar" | "imprimir") => {
    try {
      const doc = await fichaPdf(negocio, e, tratamientos?.filter((t) => t.record_id === e.id)
        .sort((a, b) => a.fecha_tratamiento.localeCompare(b.fecha_tratamiento) || a.no_tratamiento.localeCompare(b.no_tratamiento, "es", { numeric: true })) ?? null)
      if (accion === "imprimir") imprimirPdf(doc)
      else doc.save(`ficha-${e.no_ficha}.pdf`)
    } catch (error) {
      console.error(error)
      toast.error("No se pudo generar el PDF. Inténtalo de nuevo.")
    }
  }

  const visibles = expedientes.filter((e) => contiene(e.paciente.nombre, busqueda) || contiene(e.no_ficha, busqueda))

  const exportar = () => descargarCsv("expedientes",
    ["No. Ficha", "No. Cita", "Paciente", "Edad", "Sexo", "Teléfono", "Médico", "Motivo", "Fecha", "Piezas marcadas"],
    visibles.map((e) => [e.no_ficha, e.no_cita, e.paciente.nombre, e.paciente.edad, e.paciente.sexo, e.paciente.telefono,
      e.nombre_medico, e.motivo_consulta, fechaClinica(e.created_at),
      e.odontograma.map((p) => `${p.id}: ${nombreCondicion(p.condition)}`).join("; ")]))

  return (
    <Pagina titulo="Expedientes Clínicos" descripcion="Gestión de fichas clínicas de pacientes">
      <div ref={arriba} className="scroll-mt-20 grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
        <div className="xl:col-span-1 space-y-4">
          <Card className="entrar border-border/50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Ficha Clínica</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); guardar() }}>
                <div className="grid grid-cols-2 gap-3">
                  <CampoFicha etiqueta="No Ficha:" readOnly disabled={bloqueado} value={actual?.no_ficha ?? (activo ? "Automático" : "")} />
                  <CampoFicha etiqueta="No Cita:" list="citas" autoComplete="off" disabled={bloqueado} value={form.no_cita} onChange={(e) => cambiarCita(e.target.value)} />
                  <datalist id="citas">
                    {citas.map((c) => <option key={c.id} value={c.no_cita}>{`${c.paciente_nombre} · ${formatoFecha(c.fecha_cita)}`}</option>)}
                  </datalist>
                </div>
                <CampoFicha etiqueta="Paciente:" required disabled={bloqueado} value={form.paciente} onChange={(e) => poner({ paciente: e.target.value })} />
                <div className="grid grid-cols-2 gap-3">
                  <CampoFicha etiqueta="Edad:" type="number" min={0} max={130} step={1} disabled={bloqueado} value={form.edad} onChange={(e) => poner({ edad: e.target.value })} />
                  <div className="space-y-1">
                    <Label htmlFor="sexo" className="text-xs">Sexo:</Label>
                    <Select value={form.sexo} onValueChange={(v) => poner({ sexo: v as typeof form.sexo })} disabled={bloqueado}>
                      <SelectTrigger id="sexo" size="sm" className="w-full text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Masculino">Masculino</SelectItem>
                        <SelectItem value="Femenino">Femenino</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <CampoFicha etiqueta="Teléfono:" type="tel" disabled={bloqueado} value={form.telefono} onChange={(e) => poner({ telefono: e.target.value })} />
                <CampoFicha etiqueta="Nombre del Médico:" list="medicos" autoComplete="off" disabled={bloqueado} value={form.nombre_medico} onChange={(e) => poner({ nombre_medico: e.target.value })} />
                <datalist id="medicos">{doctores.map((d) => <option key={d.id} value={d.nombre} />)}</datalist>
                <CampoFicha area etiqueta="Motivo de la Consulta:" disabled={bloqueado} value={form.motivo_consulta} onChange={(e) => poner({ motivo_consulta: e.target.value })} />
                {puedeEditar && (
                  <div className="flex gap-2 pt-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => limpiar(true)} className="flex-1"><Plus /> Nueva Ficha</Button>
                    <Button size="sm" disabled={bloqueado || pendiente} className="flex-1">
                      {pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar
                    </Button>
                  </div>
                )}
              </form>
            </CardContent>
          </Card>

          <Card className="entrar border-border/50">
            <CardHeader><CardTitle className="text-sm">Historia Médica Anterior (H.M.A.)</CardTitle></CardHeader>
            <CardContent>
              <Casillas prefijo="hma" items={HISTORIA_MEDICA} valores={form.historia_medica} disabled={bloqueado}
                onCambio={(k, v) => poner({ historia_medica: { ...form.historia_medica, [k]: v } })} />
            </CardContent>
          </Card>

          <Card className="entrar border-border/50">
            <CardHeader><CardTitle className="text-sm">Historia Odontológica Anterior (H.O.A)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Casillas prefijo="hoa" items={HISTORIA_ODONTOLOGICA} valores={form.historia_odontologica} disabled={bloqueado}
                onCambio={(k, v) => poner({ historia_odontologica: { ...form.historia_odontologica, [k]: v } })} />
              <CampoFicha etiqueta="Dolor Dentario:" disabled={bloqueado} value={form.dolor_dentario} onChange={(e) => poner({ dolor_dentario: e.target.value })} />
              <CampoFicha area etiqueta="Otras:" disabled={bloqueado} value={form.otras} onChange={(e) => poner({ otras: e.target.value })} />
            </CardContent>
          </Card>

          <Card className="entrar border-border/50">
            <CardHeader><CardTitle className="text-sm">Evaluación de la Oclusión</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {OCLUSIONES.map(({ value, label }) => (
                <div key={value} className="flex items-center gap-2">
                  <Checkbox id={value} checked={form.evaluacion_oclusion === value} disabled={bloqueado}
                    onCheckedChange={(v) => v && poner({ evaluacion_oclusion: value })} />
                  <Label htmlFor={value} className="text-xs cursor-pointer">{label}</Label>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="xl:col-span-2 space-y-4 min-w-0">
          <Card className="entrar entrar-2 border-border/50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><User className="w-5 h-5 text-primary" /> Odontograma del Paciente</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3 mb-4 p-3 bg-muted/50 rounded-lg">
                {CONDICIONES.map(({ label, color }) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className={`w-4 h-4 rounded-full ${color}`} />
                    <span className="text-xs text-muted-foreground">{label}</span>
                  </div>
                ))}
              </div>
              <div className="bg-muted/30 rounded-lg p-4 overflow-x-auto">
                <Odontogram teeth={piezas} onToothClick={setPieza} disabled={bloqueado} />
              </div>
              {!activo && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {puedeEditar ? "Pulsa Nueva Ficha o abre un expediente para marcar piezas." : "Abre un expediente para ver su odontograma."}
                </p>
              )}
              {puedeEditar && (
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setPiezas([])} disabled={bloqueado || !piezas.length}>
                  <Trash2 /> Limpiar
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="entrar entrar-2 border-border/50">
            <CardHeader><CardTitle className="text-sm">Observaciones del Odontograma</CardTitle></CardHeader>
            <CardContent>
              <CampoFicha area etiqueta="Aspectos de las piezas:" disabled={bloqueado} value={form.observaciones}
                placeholder="Ingrese observaciones sobre las piezas dentales..." onChange={(e) => poner({ observaciones: e.target.value })} />
            </CardContent>
          </Card>

          {piezas.length > 0 && (
            <Card className="border-border/50">
              <CardHeader><CardTitle className="text-sm">Piezas Dentales Marcadas</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {piezas.map((p) => (
                  <Badge key={p.id} className={`${COLOR_TEXTO[p.condition]} text-white`}>Pieza {p.id}: {nombreCondicion(p.condition)}</Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card className="entrar entrar-3 border-border/50">
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <CardTitle className="text-lg">Consulta de Expedientes</CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input aria-label="Buscar expedientes" placeholder="Buscar por paciente o ficha..." value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)} className="pl-9 md:w-64" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>No. Ficha</TableHead>
                  <TableHead>Paciente</TableHead>
                  <TableHead className="hidden md:table-cell">Edad</TableHead>
                  <TableHead className="hidden md:table-cell">Médico</TableHead>
                  <TableHead className="hidden lg:table-cell">Fecha</TableHead>
                  <TableHead className="hidden lg:table-cell">Piezas Marcadas</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      {expedientes.length ? "No se encontraron expedientes" : "Todavía no hay expedientes registrados"}
                    </TableCell>
                  </TableRow>
                ) : visibles.map((e) => (
                  <TableRow key={e.id} className={actual?.id === e.id ? "bg-primary/10" : ""}>
                    <TableCell className="font-mono font-medium">{e.no_ficha}</TableCell>
                    <TableCell>{e.paciente.nombre}</TableCell>
                    <TableCell className="hidden md:table-cell">{e.paciente.edad === null ? "-" : `${e.paciente.edad} años`}</TableCell>
                    <TableCell className="hidden md:table-cell">{e.nombre_medico ?? "-"}</TableCell>
                    <TableCell className="hidden lg:table-cell">{fechaClinica(e.created_at)}</TableCell>
                    <TableCell className="hidden lg:table-cell"><Badge variant="secondary">{e.odontograma.length} piezas</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => abrir(e)} aria-label={`${puedeEditar ? "Editar" : "Ver"} ${e.no_ficha}`}>
                          {puedeEditar ? <Edit /> : <Eye />}
                        </Button>
                        <Button variant="ghost" size="icon" title="Imprimir ficha" onClick={() => generarPdf(e, "imprimir")} aria-label={`Imprimir ${e.no_ficha}`}><Printer /></Button>
                        <Button variant="ghost" size="icon" title="Descargar PDF" onClick={() => generarPdf(e, "descargar")} aria-label={`PDF de ${e.no_ficha}`}><FileDown /></Button>
                        {puedeEditar && puede("P013") && (
                          <Button variant="ghost" size="icon" onClick={() => setBorrar(e)} aria-label={`Eliminar ${e.no_ficha}`}>
                            <Trash2 className="text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex justify-between items-center mt-4 text-sm text-muted-foreground">
            <span>Mostrando {visibles.length} de {expedientes.length} expedientes</span>
            <Button variant="outline" size="sm" onClick={exportar} disabled={!visibles.length}><Download /> Exportar a Excel (CSV)</Button>
          </div>
        </CardContent>
      </Card>

      <ConditionDialog open={pieza !== null} onClose={() => setPieza(null)} toothId={pieza}
        currentCondition={piezas.find((p) => p.id === pieza)?.condition ?? "normal"} onSelect={marcar} />
      <ConfirmarEliminacion abierto={!!borrar} que={`el expediente ${borrar?.no_ficha} de ${borrar?.paciente.nombre}`}
        onCancelar={() => setBorrar(null)}
        onConfirmar={() => {
          const e = borrar!
          setBorrar(null)
          ejecutar(() => eliminarExpediente(e.id), () => actual?.id === e.id && limpiar(false))
        }} />
    </Pagina>
  )
}
