import type { Respaldo } from "@/lib/respaldo"
import { fechaClinica, formatoFecha, formatoHora } from "@/lib/fechas"
import { HISTORIA_MEDICA, HISTORIA_ODONTOLOGICA, OCLUSIONES } from "@/lib/types"
import { descargar } from "@/lib/utils"

type Fila = Record<string, unknown>
type Celda = string | number | null

/** Un libro con una hoja por tabla, con nombres en vez de identificadores internos. */
export async function descargarExcel(nombre: string, { tablas: t }: Respaldo) {
  const { default: escribir } = await import("write-excel-file/browser")
  const pacientes = new Map(t.patients.map((p) => [p.id, p]))
  const fichas = new Map(t.clinical_records.map((e) => [e.id, e]))
  const paciente = (ficha?: Fila) => (pacientes.get(ficha?.patient_id)?.nombre ?? "") as string
  const v = (x: unknown) => (typeof x === "number" || typeof x === "string" ? x : null)
  const marcadas = (items: readonly { key: string; label: string }[], x: unknown) =>
    items.filter((i) => (x as Record<string, boolean> | null)?.[i.key]).map((i) => i.label).join(", ")

  const hojas: [string, string[], Celda[][]][] = [
    ["Pacientes", ["Nombre", "Edad", "Sexo", "Teléfono", "Registrado"],
      t.patients.map((p) => [v(p.nombre), v(p.edad), v(p.sexo), v(p.telefono), fechaClinica(String(p.created_at))])],
    ["Citas", ["No. Cita", "Fecha", "Inicio", "Fin", "Paciente", "Teléfono", "Consulta", "Doctor", "Estado"],
      t.appointments.map((c) => [v(c.no_cita), formatoFecha(String(c.fecha_cita)), formatoHora(String(c.hora_inicio)),
        c.hora_fin ? formatoHora(String(c.hora_fin)) : null, v(c.paciente_nombre), v(c.telefono), v(c.tipo_consulta), v(c.doctor_nombre), v(c.estado)])],
    ["Expedientes", ["No. Ficha", "No. Cita", "Paciente", "Médico", "Motivo", "Historia médica", "Historia odontológica", "Dolor dentario", "Otras", "Oclusión", "Observaciones", "Fecha"],
      t.clinical_records.map((e) => [v(e.no_ficha), v(e.no_cita), paciente(e), v(e.nombre_medico), v(e.motivo_consulta),
        marcadas(HISTORIA_MEDICA, e.historia_medica), marcadas(HISTORIA_ODONTOLOGICA, e.historia_odontologica), v(e.dolor_dentario), v(e.otras),
        OCLUSIONES.find((o) => o.value === e.evaluacion_oclusion)?.label ?? null, v(e.observaciones), fechaClinica(String(e.created_at))])],
    ["Odontograma", ["No. Ficha", "Paciente", "Pieza", "Condición"],
      t.tooth_conditions.map((d) => [v(fichas.get(d.record_id)?.no_ficha), paciente(fichas.get(d.record_id)), v(d.pieza), v(d.condicion)])],
    ["Tratamientos", ["No. Tratamiento", "No. Ficha", "Paciente", "Fecha", "Pieza", "Tratamiento", "Valor"],
      t.treatments.map((x) => [v(x.no_tratamiento), v(fichas.get(x.record_id)?.no_ficha), paciente(fichas.get(x.record_id)),
        formatoFecha(String(x.fecha_tratamiento)), v(x.pieza), v(x.tratamiento), v(x.valor)])],
    ["Evolución", ["No. Ficha", "Paciente", "Fecha", "Piezas marcadas"],
      t.odontogram_history.map((h) => [v(fichas.get(h.record_id)?.no_ficha), paciente(fichas.get(h.record_id)), formatoFecha(String(h.fecha)),
        (h.piezas as { id: number; condition: string }[]).map((p) => `${p.id}: ${p.condition}`).join(", ")])],
    ["Imágenes", ["No. Ficha", "Paciente", "Fecha", "Tipo", "Pieza", "Nota"],
      t.clinical_images.map((i) => [v(fichas.get(i.record_id)?.no_ficha), paciente(fichas.get(i.record_id)), formatoFecha(String(i.fecha)),
        v(i.tipo), v(i.pieza), v(i.nota)])],
  ]
  const libro = escribir(hojas.map(([sheet, titulos, filas]) => ({
    sheet, stickyRowsCount: 1, columns: titulos.map((x) => ({ width: Math.max(14, x.length + 4) })),
    data: [titulos.map((value) => ({ value, fontWeight: "bold" as const })), ...filas],
  })))
  descargar(nombre, await libro.toBlob())
}
