"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Download, Loader2, Printer, Search } from "lucide-react"
import { toast } from "sonner"
import { useSesion } from "@/components/dashboard/contexto"
import { Campo } from "@/components/shared/campo"
import { Pagina } from "@/components/shared/pagina"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { formatoFecha, rangoSemana } from "@/lib/fechas"
import { imprimirPdf, reportePdf, sumar, type ResumenReporte } from "@/lib/pdf"
import { ESTADOS_CITA, type Cita, type TratamientoReporte } from "@/lib/types"
import { dinero } from "@/lib/utils"

function agrupar<T>(filas: T[], clave: (f: T) => string): [string, T[]][] {
  const grupos = new Map<string, T[]>()
  for (const f of filas) grupos.set(clave(f), [...(grupos.get(clave(f)) ?? []), f])
  return [...grupos].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "es"))
}

function resumir(citas: Cita[] | null, tratamientos: TratamientoReporte[] | null): ResumenReporte[] {
  const cuentas = (g: [string, unknown[]][]) => g.map(([k, v]) => [k, v.length] as [string, number])
  return [
    ...(citas ? [
      { titulo: "Citas por estado", filas: [
        ...ESTADOS_CITA.map((e) => [e, citas.filter((c) => c.estado === e).length] as [string, number]), ["Total", citas.length] as [string, number]] },
      ...(citas.length ? [
        { titulo: "Citas por tipo de consulta", filas: cuentas(agrupar(citas, (c) => c.tipo_consulta)) },
        { titulo: "Citas por doctor", filas: cuentas(agrupar(citas, (c) => c.doctor_nombre ?? "Sin asignar")) },
      ] : []),
    ] : []),
    ...(tratamientos ? [{ titulo: "Tratamientos por médico (valor)", filas: [
      ...agrupar(tratamientos, (t) => t.expediente.nombre_medico ?? "Sin asignar")
        .map(([k, v]) => [`${k} (${v.length})`, dinero(sumar(v))] as [string, string]),
      [`Total (${tratamientos.length})`, dinero(sumar(tratamientos))] as [string, string]] }] : []),
  ]
}

export function ReportesCliente({ rango, hoy, citas, tratamientos }: {
  rango: { desde: string; hasta: string }; hoy: string; citas: Cita[] | null; tratamientos: TratamientoReporte[] | null
}) {
  const { negocio } = useSesion()
  const router = useRouter()
  const [cargando, iniciar] = useTransition()
  const [form, setForm] = useState(rango)
  const resumenes = resumir(citas, tratamientos)
  const vacio = !citas?.length && !tratamientos?.length

  const ver = (r: typeof rango) => iniciar(() => router.push(`/dashboard/reportes?desde=${r.desde}&hasta=${r.hasta}`))
  const [inicioSemana, finSemana] = rangoSemana(hoy)
  const [anio, mes] = hoy.split("-").map(Number)
  const finMes = new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10)
  const atajos = [
    ["Hoy", { desde: hoy, hasta: hoy }], ["Esta semana", { desde: inicioSemana, hasta: finSemana }],
    ["Este mes", { desde: `${hoy.slice(0, 7)}-01`, hasta: finMes }], ["Este año", { desde: `${anio}-01-01`, hasta: `${anio}-12-31` }],
  ] as const

  const generar = async (accion: "descargar" | "imprimir") => {
    try {
      const doc = await reportePdf(negocio, `Del ${formatoFecha(rango.desde)} al ${formatoFecha(rango.hasta)}`, resumenes, citas, tratamientos)
      const archivo = `reporte-${rango.desde}-a-${rango.hasta}.pdf`
      if (accion === "descargar") doc.save(archivo)
      else if (!imprimirPdf(doc, archivo)) toast.info("Descargamos el reporte en PDF. Ábrelo y elige Imprimir.")
    } catch (e) {
      console.error(e)
      toast.error("No se pudo generar el PDF. Inténtalo de nuevo.")
    }
  }

  return (
    <Pagina titulo="Reportes" descripcion="Citas y tratamientos por período">
      <Card className="entrar border-border/50 mb-6">
        <CardContent className="space-y-4">
          <form className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end" onSubmit={(e) => { e.preventDefault(); ver(form) }}>
            <Campo etiqueta="Desde" type="date" required valor={form.desde} onCambio={(v) => setForm({ ...form, desde: v })} />
            <Campo etiqueta="Hasta" type="date" required valor={form.hasta} onCambio={(v) => setForm({ ...form, hasta: v })} />
            <Button disabled={cargando}>{cargando ? <Loader2 className="animate-spin" /> : <Search />} Ver reporte</Button>
          </form>
          <div className="flex flex-wrap gap-2">
            {atajos.map(([nombre, r]) => (
              <Button key={nombre} size="sm" disabled={cargando} onClick={() => ver(r)}
                variant={r.desde === rango.desde && r.hasta === rango.hasta ? "secondary" : "outline"}>{nombre}</Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-semibold">Del {formatoFecha(rango.desde)} al {formatoFecha(rango.hasta)}</h2>
        <div className="flex gap-2">
          <Button variant="outline" disabled={vacio} onClick={() => generar("imprimir")}><Printer /> Imprimir</Button>
          <Button disabled={vacio} onClick={() => generar("descargar")}><Download /> Descargar PDF</Button>
        </div>
      </div>
      {vacio && (
        <p className="mb-4 text-sm text-muted-foreground">
          {resumenes.length ? "No hay citas ni tratamientos en este período." : "Tu rol no tiene acceso a citas ni a tratamientos, así que no hay reportes que mostrar."}
        </p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {resumenes.map((r) => (
          <Card key={r.titulo} className="entrar entrar-2 border-border/50">
            <CardHeader><CardTitle className="text-lg">{r.titulo}</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {r.filas.map(([nombre, valor]) => (
                    <TableRow key={nombre} className={nombre.startsWith("Total") ? "font-semibold" : ""}>
                      <TableCell className="whitespace-normal">{nombre}</TableCell>
                      <TableCell className="text-right">{valor}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>
    </Pagina>
  )
}
