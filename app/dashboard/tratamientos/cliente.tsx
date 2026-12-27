"use client"

import { useMemo, useState } from "react"
import { Download, Edit, Eraser, FileText, Loader2, Plus, Save, Search, Stethoscope, Trash2 } from "lucide-react"
import { useSesion } from "@/components/dashboard/contexto"
import { Campo, Selector } from "@/components/shared/campo"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { Pagina } from "@/components/shared/pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { eliminarTratamiento, guardarTratamiento } from "@/lib/actions/clinica"
import { formatoFecha } from "@/lib/fechas"
import type { ExpedienteResumen, Tratamiento } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { contiene, descargarCsv, dinero } from "@/lib/utils"

const GENERAL = "general"
const PIEZAS = [
  { value: GENERAL, label: "N/A (General)" },
  ...[1, 2, 3, 4].flatMap((c) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: `${c}${n}`, label: `Pieza ${c}${n}` }))),
]
const FILTROS = { paciente: "", telefono: "", medico: "", motivo: "" }

export function TratamientosCliente({ tratamientos, expedientes, hoy }: {
  tratamientos: Tratamiento[]; expedientes: ExpedienteResumen[]; hoy: string
}) {
  const { puede, negocio } = useSesion()
  const { pendiente, ejecutar } = useAccion()
  const vacio = { expediente: "", fecha: hoy, pieza: GENERAL, tratamiento: "", valor: "" }
  const [form, setForm] = useState(vacio)
  const [editando, setEditando] = useState<Tratamiento | null>(null)
  const [borrar, setBorrar] = useState<Tratamiento | null>(null)
  const [filtros, setFiltros] = useState(FILTROS)
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))

  const porId = useMemo(() => new Map(expedientes.map((e) => [e.id, e])), [expedientes])
  const elegido = porId.get(form.expediente)

  const nuevo = () => { setForm(vacio); setEditando(null) }
  const editar = (t: Tratamiento) => {
    setEditando(t)
    setForm({
      expediente: t.record_id, fecha: t.fecha_tratamiento, pieza: t.pieza?.toString() ?? GENERAL,
      tratamiento: t.tratamiento, valor: String(t.valor),
    })
  }
  const guardar = () => ejecutar(() => guardarTratamiento({
    id: editando?.id ?? null, record_id: form.expediente, fecha_tratamiento: form.fecha,
    pieza: form.pieza === GENERAL ? null : Number(form.pieza), tratamiento: form.tratamiento, valor: Number(form.valor),
  }), nuevo)

  const visibles = tratamientos.filter((t) => {
    const e = porId.get(t.record_id)
    return contiene(e?.paciente.nombre, filtros.paciente) && contiene(e?.paciente.telefono, filtros.telefono)
      && contiene(e?.nombre_medico, filtros.medico) && contiene(e?.motivo_consulta, filtros.motivo)
  })
  // En centavos para no arrastrar errores de redondeo.
  const total = visibles.reduce((s, t) => s + Math.round(t.valor * 100), 0) / 100

  const exportar = () => descargarCsv(`tratamientos-${hoy}`,
    ["No. Tratamiento", "No. Expediente", "Paciente", "Teléfono", "Médico", "Fecha", "Pieza", "Tratamiento", "Valor"],
    visibles.map((t) => {
      const e = porId.get(t.record_id)
      return [t.no_tratamiento, e?.no_ficha ?? "", e?.paciente.nombre ?? "", e?.paciente.telefono ?? "", e?.nombre_medico ?? "",
        formatoFecha(t.fecha_tratamiento), t.pieza, t.tratamiento, t.valor]
    }))

  const info = [
    ["Paciente", elegido?.paciente.nombre], ["Teléfono", elegido?.paciente.telefono],
    ["Médico", elegido?.nombre_medico], ["Motivo", elegido?.motivo_consulta],
  ]

  return (
    <Pagina titulo="Gestión de Tratamientos" descripcion="Plan de tratamientos para pacientes">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="entrar border-border/50 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" /> Solicitud de Tratamientos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => { e.preventDefault(); guardar() }} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Campo etiqueta="No Tratamiento:" valor={editando?.no_tratamiento ?? "Automático"} />
                  <Selector etiqueta="No Expediente:" marcador="Seleccionar..." valor={form.expediente} onCambio={(v) => poner({ expediente: v })}
                    opciones={expedientes.map((e) => ({ value: e.id, label: `${e.no_ficha} - ${e.paciente.nombre}` }))} disabled={!expedientes.length} />
                  <Campo etiqueta="Fecha Tratamiento:" type="date" required valor={form.fecha} onCambio={(v) => poner({ fecha: v })} />
                  <Selector etiqueta="No Pieza:" valor={form.pieza} onCambio={(v) => poner({ pieza: v })} opciones={PIEZAS} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tratamiento">Tratamiento:</Label>
                  <Textarea id="tratamiento" rows={4} required value={form.tratamiento} onChange={(e) => poner({ tratamiento: e.target.value })}
                    placeholder="Describa el tratamiento a realizar..." />
                </div>
                <Campo etiqueta={`Valor (${negocio.moneda}):`} type="number" min="0.01" step="0.01" required placeholder="0.00"
                  valor={form.valor} onCambio={(v) => poner({ valor: v })} />
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                  <h4 className="font-semibold mb-3 flex items-center gap-2"><FileText className="w-4 h-4" /> Información del Paciente</h4>
                  <dl className="space-y-3 text-sm">
                    {info.map(([etiqueta, valor]) => (
                      <div key={etiqueta} className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">{etiqueta}:</dt>
                        <dd className="font-medium text-right break-words min-w-0">{valor || "-"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {!expedientes.length && (
                  <p className="text-sm text-muted-foreground">Primero registra un expediente para poder asociarle tratamientos.</p>
                )}
                <div className="flex flex-wrap gap-3">
                  <Button type="button" onClick={nuevo} variant="outline" className="flex-1"><Plus /> Nuevo</Button>
                  <Button disabled={pendiente || !expedientes.length} className="flex-1">
                    {pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar
                  </Button>
                </div>
                {editando && <Badge variant="secondary" className="w-full justify-center py-2">Editando: {editando.no_tratamiento}</Badge>}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="entrar entrar-2 border-border/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Search className="w-5 h-5 text-primary" /> Filtros de Búsqueda para Tratamientos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Campo etiqueta="Paciente:" placeholder="Buscar por paciente..." valor={filtros.paciente} onCambio={(v) => setFiltros({ ...filtros, paciente: v })} />
            <Campo etiqueta="Teléfono:" placeholder="Buscar por teléfono..." valor={filtros.telefono} onCambio={(v) => setFiltros({ ...filtros, telefono: v })} />
            <Campo etiqueta="Nombre del Médico:" placeholder="Buscar por médico..." valor={filtros.medico} onCambio={(v) => setFiltros({ ...filtros, medico: v })} />
            <Campo etiqueta="Motivo de la Consulta:" placeholder="Buscar por motivo..." valor={filtros.motivo} onCambio={(v) => setFiltros({ ...filtros, motivo: v })} />
            <Button onClick={() => setFiltros(FILTROS)} variant="outline" className="w-full"><Eraser /> Limpiar</Button>
          </CardContent>
        </Card>
      </div>

      <Card className="entrar entrar-3 border-border/50">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <CardTitle className="text-xl">PLAN DE TRATAMIENTOS</CardTitle>
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="text-base px-4 py-2">Total: {dinero(total, negocio.moneda)}</Badge>
              <Badge variant="secondary" className="px-4 py-2">{visibles.length} tratamientos</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-semibold">No. Tratamiento</TableHead>
                  <TableHead className="font-semibold">No. Expediente</TableHead>
                  <TableHead className="font-semibold">Paciente</TableHead>
                  <TableHead className="font-semibold">Fecha Tratamiento</TableHead>
                  <TableHead className="font-semibold text-center">No Pieza</TableHead>
                  <TableHead className="font-semibold">Descrip. Tratamiento</TableHead>
                  <TableHead className="font-semibold text-right">Valor</TableHead>
                  <TableHead className="font-semibold text-center">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                      {tratamientos.length ? "No se encontraron tratamientos con esos filtros" : "No hay tratamientos registrados"}
                    </TableCell>
                  </TableRow>
                ) : visibles.map((t) => {
                  const e = porId.get(t.record_id)
                  return (
                    <TableRow key={t.id} className={editando?.id === t.id ? "bg-primary/10" : ""}>
                      <TableCell className="font-mono text-sm">{t.no_tratamiento}</TableCell>
                      <TableCell className="font-mono text-sm">{e?.no_ficha}</TableCell>
                      <TableCell>{e?.paciente.nombre}</TableCell>
                      <TableCell>{formatoFecha(t.fecha_tratamiento)}</TableCell>
                      <TableCell className="text-center"><Badge variant="outline">{t.pieza ?? "-"}</Badge></TableCell>
                      <TableCell className="max-w-md truncate" title={t.tratamiento}>{t.tratamiento}</TableCell>
                      <TableCell className="text-right font-semibold">{dinero(t.valor, negocio.moneda)}</TableCell>
                      <TableCell className="text-center whitespace-nowrap">
                        <Button variant="ghost" size="icon" onClick={() => editar(t)} aria-label={`Editar ${t.no_tratamiento}`}><Edit /></Button>
                        {puede("P013") && (
                          <Button variant="ghost" size="icon" onClick={() => setBorrar(t)} aria-label={`Eliminar ${t.no_tratamiento}`}>
                            <Trash2 className="text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <div className="flex justify-end mt-4">
            <Button variant="outline" size="sm" onClick={exportar} disabled={!visibles.length}><Download /> Exportar a Excel (CSV)</Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmarEliminacion abierto={!!borrar} que={`el tratamiento ${borrar?.no_tratamiento}`} onCancelar={() => setBorrar(null)}
        onConfirmar={() => {
          const t = borrar!
          setBorrar(null)
          ejecutar(() => eliminarTratamiento(t.id), () => editando?.id === t.id && nuevo())
        }} />
    </Pagina>
  )
}
