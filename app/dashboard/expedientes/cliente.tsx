"use client"

import { useId, useRef, useState } from "react"
import { Download, Edit, Eye, FileText, FileDown, Loader2, Plus, Printer, Save, Search, Trash2 } from "lucide-react"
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
import { fichaPdf, imprimirPdf, PIEZA, sumar } from "@/lib/pdf"
import {
  HISTORIA_MEDICA, HISTORIA_ODONTOLOGICA, OCLUSIONES,
  type Cita, type CondicionPieza, type Doctor, type Expediente, type PiezaMarcada, type Tratamiento,
} from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { cn, contiene, descargarCsv, dinero } from "@/lib/utils"
import { Evolucion } from "./evolucion"
import { ConditionDialog, CONDICIONES, nombreCondicion, Odontogram } from "./odontograma"

const VACIO = {
  no_cita: "", paciente: "", edad: "", sexo: "Masculino" as "Masculino" | "Femenino", telefono: "", nombre_medico: "",
  motivo_consulta: "", historia_medica: {} as Record<string, boolean>, historia_odontologica: {} as Record<string, boolean>,
  dolor_dentario: "", otras: "", evaluacion_oclusion: "normoclusion" as (typeof OCLUSIONES)[number]["value"], observaciones: "",
}

const COLOR_TEXTO: Record<CondicionPieza, string> = {
  normal: "", caries: "bg-red-600", extraccion: "bg-gray-500", tratamiento: "bg-blue-600", corona: "bg-amber-700", puente: "bg-emerald-700",
}

const desdeExpediente = (e: Expediente): typeof VACIO => ({
  no_cita: e.no_cita ?? "", paciente: e.paciente.nombre, edad: e.paciente.edad?.toString() ?? "",
  sexo: e.paciente.sexo === "Femenino" ? "Femenino" : "Masculino", telefono: e.paciente.telefono ?? "",
  nombre_medico: e.nombre_medico ?? "", motivo_consulta: e.motivo_consulta ?? "",
  historia_medica: e.historia_medica, historia_odontologica: e.historia_odontologica,
  dolor_dentario: e.dolor_dentario ?? "", otras: e.otras ?? "",
  evaluacion_oclusion: e.evaluacion_oclusion as typeof VACIO.evaluacion_oclusion, observaciones: e.observaciones ?? "",
})

/** Texto que solo cambia si cambia el contenido de la ficha: ignora el orden y las casillas sin marcar. */
const huella = (f: typeof VACIO, piezas: PiezaMarcada[]) => {
  const marcadas = (v: Record<string, boolean>) => Object.keys(v).filter((k) => v[k]).sort()
  return JSON.stringify([
    Object.keys(VACIO).map((k) => {
      const v = f[k as keyof typeof VACIO]
      return typeof v === "string" ? v : marcadas(v)
    }),
    piezas.map((p) => `${p.id}${p.condition}`).sort(),
  ])
}

/** Sección de la ficha, con los títulos azules de la ficha impresa. */
function Seccion({ titulo, className, contenido, children }: { titulo: string; className?: string; contenido?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("entrar border-border/50 min-w-0 gap-3 py-4", className)}>
      <CardHeader className="px-4 sm:px-5"><CardTitle className="text-base text-primary">{titulo}</CardTitle></CardHeader>
      <CardContent className={cn("px-4 sm:px-5", contenido)}>{children}</CardContent>
    </Card>
  )
}

function CampoFicha({ etiqueta, area, className, ...props }: { etiqueta: string; area?: boolean } & React.ComponentProps<"input"> & { valor?: never }) {
  const id = useId()
  return (
    <div className={cn("space-y-1 min-w-0", className)}>
      <Label htmlFor={id} className="text-xs">{etiqueta}</Label>
      {area
        ? <Textarea id={id} className="text-sm min-h-14" {...(props as unknown as React.ComponentProps<"textarea">)} />
        : <Input id={id} className="h-9 text-sm" {...props} />}
    </div>
  )
}

function Casillas({ items, valores, disabled, onCambio, prefijo }: {
  items: readonly { key: string; label: string }[]; valores: Record<string, boolean>; disabled: boolean
  onCambio: (key: string, v: boolean) => void; prefijo: string
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-3 gap-y-2.5">
      {items.map(({ key, label }) => (
        <div key={key} className="flex items-center gap-2">
          <Checkbox id={`${prefijo}-${key}`} checked={valores[key] ?? false} disabled={disabled}
            onCheckedChange={(v) => onCambio(key, v === true)} />
          <Label htmlFor={`${prefijo}-${key}`} className="text-[13px] leading-tight cursor-pointer">{label}</Label>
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
  const arriba = useRef<HTMLFormElement>(null)
  const [form, setForm] = useState(VACIO)
  const [piezas, setPiezas] = useState<PiezaMarcada[]>([])
  const [actual, setActual] = useState<Expediente | null>(null)
  const [activo, setActivo] = useState(false)
  const [recargar, setRecargar] = useState<string | null>(null)
  const [pieza, setPieza] = useState<number | null>(null)
  const [busqueda, setBusqueda] = useState("")
  const [borrar, setBorrar] = useState<Expediente | null>(null)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))
  const bloqueado = !activo || !puedeEditar || recargar !== null

  const limpiar = (editable: boolean) => {
    setForm(VACIO); setPiezas([]); setActual(null); setActivo(editable); setRecargar(null)
  }

  const mostrar = (e: Expediente) => {
    setForm(desdeExpediente(e)); setPiezas(e.odontograma); setActual(e); setActivo(true); setRecargar(null)
  }
  const abrir = (e: Expediente) => {
    mostrar(e)
    arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  // Después de guardar, la ficha sigue abierta con los datos que quedaron en la base.
  const recargado = recargar && expedientes.find((e) => e.no_ficha === recargar)
  if (recargado && recargado !== actual) mostrar(recargado)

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
  }), (codigo) => setRecargar(codigo ?? null))

  const planDe = (e: Expediente) => tratamientos?.filter((t) => t.record_id === e.id)
    .sort((a, b) => a.fecha_tratamiento.localeCompare(b.fecha_tratamiento) || a.no_tratamiento.localeCompare(b.no_tratamiento, "es", { numeric: true })) ?? null

  // Siempre usa la ficha guardada, no los cambios sin guardar del formulario.
  const generarPdf = async (e: Expediente, accion: "descargar" | "imprimir") => {
    try {
      const doc = await fichaPdf(negocio, e, planDe(e))
      const archivo = `ficha-${e.no_ficha}.pdf`
      if (accion === "descargar") doc.save(archivo)
      else if (!imprimirPdf(doc, archivo)) toast.info("Descargamos la ficha en PDF. Ábrela y elige Imprimir.")
    } catch (error) {
      console.error(error)
      toast.error("No se pudo generar el PDF. Inténtalo de nuevo.")
    }
  }

  const pdfAbierta = (accion: "descargar" | "imprimir") => {
    if (!actual) return void toast.info(activo ? "Guarda la ficha para poder imprimirla." : "Abre una ficha de la lista para imprimirla.")
    if (puedeEditar && huella(form, piezas) !== huella(desdeExpediente(actual), actual.odontograma)) {
      return void toast.warning("Hay cambios sin guardar. Guarda la ficha antes de imprimirla.")
    }
    void generarPdf(actual, accion)
  }
  const plan = actual && planDe(actual)

  const visibles = expedientes.filter((e) => contiene(e.paciente.nombre, busqueda) || contiene(e.no_ficha, busqueda))

  const exportar = () => descargarCsv("expedientes",
    ["No. Ficha", "No. Cita", "Paciente", "Edad", "Sexo", "Teléfono", "Médico", "Motivo", "Fecha", "Piezas marcadas"],
    visibles.map((e) => [e.no_ficha, e.no_cita, e.paciente.nombre, e.paciente.edad, e.paciente.sexo, e.paciente.telefono,
      e.nombre_medico, e.motivo_consulta, fechaClinica(e.created_at),
      e.odontograma.map((p) => `${p.id}: ${nombreCondicion(p.condition)}`).join("; ")]))

  return (
    <Pagina titulo="Expedientes Clínicos" descripcion="Gestión de fichas clínicas de pacientes">
      <form ref={arriba} className="scroll-mt-20 space-y-4 mb-6" onSubmit={(e) => { e.preventDefault(); guardar() }}>
        <div className="z-30 flex flex-col gap-3 rounded-xl border border-border/50 border-b-2 border-b-primary bg-card px-4 py-3 shadow-sm sm:px-5 md:sticky md:top-[4.5rem] lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-bold"><FileText className="w-5 h-5 text-primary" /> Ficha Clínica</h2>
            <p className="truncate text-sm text-muted-foreground">
              {actual ? `No. ${actual.no_ficha} · ${fechaClinica(actual.created_at)} · ${actual.paciente.nombre}`
                : activo ? "Ficha nueva, sin guardar"
                : puedeEditar ? "Pulsa Nueva Ficha o abre una de la lista" : "Abre una ficha de la lista"}
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
            {puedeEditar && (
              <>
                <Button type="button" variant="outline" onClick={() => limpiar(true)}><Plus /> Nueva Ficha</Button>
                <Button disabled={bloqueado || pendiente}>{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar</Button>
              </>
            )}
            <Button type="button" variant="outline" onClick={() => pdfAbierta("imprimir")}><Printer /> Imprimir ficha</Button>
            <Button type="button" variant="outline" onClick={() => pdfAbierta("descargar")}><FileDown /> Descargar PDF</Button>
          </div>
        </div>

        <Seccion titulo="Datos del paciente" contenido="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
          <CampoFicha etiqueta="No Ficha:" readOnly disabled={bloqueado} value={actual?.no_ficha ?? (activo ? "Automático" : "")} />
          <CampoFicha etiqueta="No Cita:" list="citas" autoComplete="off" disabled={bloqueado} value={form.no_cita} onChange={(e) => cambiarCita(e.target.value)} />
          <datalist id="citas">
            {citas.map((c) => <option key={c.id} value={c.no_cita}>{`${c.paciente_nombre} · ${formatoFecha(c.fecha_cita)}`}</option>)}
          </datalist>
          <CampoFicha className="col-span-2 xl:col-span-3" etiqueta="Paciente:" required disabled={bloqueado} value={form.paciente} onChange={(e) => poner({ paciente: e.target.value })} />
          <CampoFicha etiqueta="Edad:" type="number" min={0} max={130} step={1} disabled={bloqueado} value={form.edad} onChange={(e) => poner({ edad: e.target.value })} />
          <div className="space-y-1 min-w-0">
            <Label htmlFor="sexo" className="text-xs">Sexo:</Label>
            <Select value={form.sexo} onValueChange={(v) => poner({ sexo: v as typeof form.sexo })} disabled={bloqueado}>
              <SelectTrigger id="sexo" className="w-full text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Masculino">Masculino</SelectItem>
                <SelectItem value="Femenino">Femenino</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <CampoFicha className="col-span-2 xl:col-span-1" etiqueta="Teléfono:" type="tel" disabled={bloqueado} value={form.telefono} onChange={(e) => poner({ telefono: e.target.value })} />
          <CampoFicha className="col-span-2 xl:col-span-3" etiqueta="Nombre del Médico:" list="medicos" autoComplete="off" disabled={bloqueado} value={form.nombre_medico} onChange={(e) => poner({ nombre_medico: e.target.value })} />
          <datalist id="medicos">{doctores.map((d) => <option key={d.id} value={d.nombre} />)}</datalist>
          <CampoFicha area className="col-span-2 xl:col-span-5" etiqueta="Motivo de la Consulta:" disabled={bloqueado} value={form.motivo_consulta} onChange={(e) => poner({ motivo_consulta: e.target.value })} />
        </Seccion>

        <div className="grid gap-4 xl:grid-cols-2">
          <Seccion titulo="Historia clínica" className="entrar-2" contenido="space-y-4">
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold">Historia Médica Anterior (H.M.A.)</h3>
              <Casillas prefijo="hma" items={HISTORIA_MEDICA} valores={form.historia_medica} disabled={bloqueado}
                onCambio={(k, v) => poner({ historia_medica: { ...form.historia_medica, [k]: v } })} />
            </section>
            <section className="space-y-2.5 border-t border-border pt-3">
              <h3 className="text-sm font-semibold">Historia Odontológica Anterior (H.O.A)</h3>
              <Casillas prefijo="hoa" items={HISTORIA_ODONTOLOGICA} valores={form.historia_odontologica} disabled={bloqueado}
                onCambio={(k, v) => poner({ historia_odontologica: { ...form.historia_odontologica, [k]: v } })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <CampoFicha area etiqueta="Dolor Dentario:" disabled={bloqueado} value={form.dolor_dentario} onChange={(e) => poner({ dolor_dentario: e.target.value })} />
                <CampoFicha area etiqueta="Otras:" disabled={bloqueado} value={form.otras} onChange={(e) => poner({ otras: e.target.value })} />
              </div>
            </section>
            <section className="space-y-2.5 border-t border-border pt-3">
              <h3 className="text-sm font-semibold">Evaluación de la Oclusión</h3>
              <Casillas prefijo="oclusion" items={OCLUSIONES.map(({ value, label }) => ({ key: value, label }))}
                valores={{ [form.evaluacion_oclusion]: true }} disabled={bloqueado}
                onCambio={(k, v) => v && poner({ evaluacion_oclusion: k as typeof form.evaluacion_oclusion })} />
            </section>
          </Seccion>

          <Seccion titulo="Odontograma" className="entrar-2" contenido="flex flex-1 flex-col gap-4">
            <div className="flex flex-1 items-center rounded-lg bg-muted/30 px-2 sm:px-4">
              <div className="w-full"><Odontogram teeth={piezas} onToothClick={setPieza} disabled={bloqueado} /></div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {CONDICIONES.map(({ value, label, color }) => (
                <span key={value} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={`flex w-5 h-5 items-center justify-center rounded text-[11px] font-bold text-black ${color}`}>{PIEZA[value].letra}</span>
                  {label}
                </span>
              ))}
              {puedeEditar && (
                <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={() => setPiezas([])} disabled={bloqueado || !piezas.length}>
                  <Trash2 /> Limpiar
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xs font-medium">Piezas marcadas:</h3>
              <div className="flex flex-wrap gap-2">
                {piezas.length ? piezas.map((p) => (
                  <Badge key={p.id} className={`${COLOR_TEXTO[p.condition]} text-white`}>Pieza {p.id}: {nombreCondicion(p.condition)}</Badge>
                )) : <span className="text-sm text-muted-foreground">Ninguna</span>}
              </div>
            </div>
            <CampoFicha area etiqueta="Observaciones:" disabled={bloqueado} value={form.observaciones}
              placeholder="Ingrese observaciones sobre las piezas dentales..." onChange={(e) => poner({ observaciones: e.target.value })} />
          </Seccion>
        </div>

        {!!plan?.length && (
          <Seccion titulo="Plan de tratamientos">
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>No.</TableHead><TableHead>Fecha</TableHead><TableHead>Pieza</TableHead>
                    <TableHead>Tratamiento</TableHead><TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plan.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono">{t.no_tratamiento}</TableCell>
                      <TableCell>{formatoFecha(t.fecha_tratamiento)}</TableCell>
                      <TableCell>{t.pieza ?? "-"}</TableCell>
                      <TableCell className="whitespace-normal">{t.tratamiento}</TableCell>
                      <TableCell className="text-right">{dinero(t.valor)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/50 font-semibold">
                    <TableCell colSpan={4} className="text-right">Total</TableCell>
                    <TableCell className="text-right">{dinero(sumar(plan))}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </Seccion>
        )}
      </form>

      {actual && <Evolucion key={actual.id} ficha={actual} />}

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
                        <Button variant="ghost" size="icon" title="Imprimir ficha" onClick={() => generarPdf(e, "imprimir")} aria-label={`Imprimir ${e.no_ficha}`} className="xl:w-auto xl:px-3"><Printer /><span className="hidden xl:inline">Imprimir</span></Button>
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
      <ConfirmarEliminacion abierto={!!borrar} que={`el expediente ${borrar?.no_ficha} de ${borrar?.paciente.nombre}, con su evolución y sus imágenes`}
        onCancelar={() => setBorrar(null)}
        onConfirmar={() => {
          const e = borrar!
          setBorrar(null)
          ejecutar(() => eliminarExpediente(e.id), () => actual?.id === e.id && limpiar(false))
        }} />
    </Pagina>
  )
}
