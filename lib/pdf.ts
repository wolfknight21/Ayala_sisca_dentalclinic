import type { jsPDF } from "jspdf"
import type { RowInput, UserOptions } from "jspdf-autotable"
import { fechaClinica, formatoFecha, formatoFechaHora, formatoHora } from "@/lib/fechas"
import {
  HISTORIA_MEDICA, HISTORIA_ODONTOLOGICA, OCLUSIONES,
  type Cita, type CondicionPieza, type Expediente, type Negocio, type Tratamiento, type TratamientoReporte,
} from "@/lib/types"
import { dinero } from "@/lib/utils"

const MARGEN = 15
const AZUL: [number, number, number] = [0, 105, 190]
const GRIS: [number, number, number] = [90, 100, 110]

/** Las fuentes del PDF cubren español; lo demás se simplifica para que no salgan símbolos raros. */
const limpio = (v: string | number | null | undefined) =>
  String(v ?? "")
    .replace(/[\u00a0\u2000-\u200b\u202f]/g, " ").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-").replace(/\t/g, " ").replace(/\r/g, "")
    .replace(/[^\n\x20-\xff]/gu, (c) => c.normalize("NFD").replace(/[^\x20-\xff]/g, "") || "?")

type Tabla = (opciones: UserOptions) => void
interface Hoja { doc: jsPDF; tabla: Tabla; y: () => number; espacio: (alto: number) => number }

async function crearHoja(negocio: Negocio, titulo: string, detalle: string): Promise<Hoja> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
  const doc = new jsPDF({ unit: "mm", format: "letter" })
  const ancho = doc.internal.pageSize.getWidth()
  let x = MARGEN
  if (negocio.logo) {
    try {
      const { width, height } = doc.getImageProperties(negocio.logo)
      const escala = 18 / Math.max(width, height)
      doc.addImage(negocio.logo, MARGEN, 12, width * escala, height * escala)
      x += width * escala + 4
    } catch {
      // Un logotipo que el PDF no admite no debe impedir imprimir la ficha.
    }
  }
  doc.setFont("helvetica", "bold").setFontSize(14).text(limpio(negocio.nombre_comercial), x, 18)
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...GRIS)
  const contacto = [negocio.direccion, negocio.telefono && `Tel. ${negocio.telefono}`].filter(Boolean).join(" · ")
  if (contacto) doc.text(doc.splitTextToSize(limpio(contacto), ancho - x - 75).slice(0, 2), x, 23)
  doc.setTextColor(0).setFont("helvetica", "bold").setFontSize(13).text(limpio(titulo), ancho - MARGEN, 18, { align: "right" })
  doc.setFont("helvetica", "normal").setFontSize(9).text(limpio(detalle), ancho - MARGEN, 23, { align: "right" })
  const raya = negocio.logo ? 33 : 28
  doc.setDrawColor(...AZUL).setLineWidth(0.5).line(MARGEN, raya, ancho - MARGEN, raya)

  let y = raya + 5
  return {
    doc,
    y: () => y,
    /** Reserva alto en la página y devuelve dónde empezar a dibujar. */
    espacio(alto) {
      if (y + alto > doc.internal.pageSize.getHeight() - 18) { doc.addPage(); y = MARGEN }
      const inicio = y
      y += alto
      return inicio
    },
    tabla(opciones) {
      autoTable(doc, {
        startY: y, margin: { left: MARGEN, right: MARGEN, bottom: 18 }, theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 1.6, lineColor: [215, 220, 226], textColor: 30, overflow: "linebreak" },
        headStyles: { fillColor: AZUL, textColor: 255 },
        ...opciones,
        didParseCell: ({ cell }) => { cell.text = cell.text.map(limpio) },
      })
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5
    },
  }
}

function terminar(doc: jsPDF) {
  const ancho = doc.internal.pageSize.getWidth()
  const alto = doc.internal.pageSize.getHeight()
  const total = doc.getNumberOfPages()
  const impreso = limpio(`Generado el ${formatoFechaHora(new Date().toISOString())}`)
  for (let i = 1; i <= total; i++) {
    doc.setPage(i).setFont("helvetica", "normal").setFontSize(8).setTextColor(...GRIS)
    doc.text(impreso, MARGEN, alto - 9)
    doc.text(`Página ${i} de ${total}`, ancho - MARGEN, alto - 9, { align: "right" })
  }
  return doc
}

function seccion({ doc, espacio }: Hoja, titulo: string, siguiente = 14) {
  // Pide también sitio para lo que sigue, para no dejar un título solo al pie.
  const y = espacio(siguiente + 6)
  doc.setFont("helvetica", "bold").setFontSize(10.5).setTextColor(...AZUL).text(limpio(titulo), MARGEN, y + 3)
  doc.setTextColor(0)
  espacio(-siguiente)
}

/** Color de la pieza y letra, para distinguirla también en blanco y negro. */
export const PIEZA: Record<CondicionPieza, { color: [number, number, number]; letra: string; nombre: string }> = {
  normal: { color: [255, 255, 255], letra: "", nombre: "Normal" },
  caries: { color: [239, 68, 68], letra: "C", nombre: "Caries" },
  extraccion: { color: [156, 163, 175], letra: "X", nombre: "Extracción" },
  tratamiento: { color: [96, 150, 246], letra: "T", nombre: "Tratamiento" },
  corona: { color: [251, 191, 36], letra: "K", nombre: "Corona" },
  puente: { color: [52, 190, 140], letra: "P", nombre: "Puente" },
}

function odontograma({ doc, espacio }: Hoja, e: Expediente) {
  const y = espacio(53)
  const centro = doc.internal.pageSize.getWidth() / 2
  const marcas = new Map(e.odontograma.map((p) => [p.id, p.condition]))
  const diente = (id: number, x: number, yd: number, superior: boolean) => {
    const { color, letra } = PIEZA[marcas.get(id) ?? "normal"]
    doc.setDrawColor(90).setLineWidth(0.3).setFillColor(...color).roundedRect(x, yd, 8, 13, 3, 3, "FD")
    doc.setFont("helvetica", "bold").setFontSize(9).text(letra, x + 4, yd + 7.8, { align: "center" })
    doc.setFont("helvetica", "normal").setFontSize(7.5).text(String(id), x + 4, superior ? yd - 1.5 : yd + 16.5, { align: "center" })
  }
  for (let n = 1; n <= 8; n++) {
    const derecha = centro - 2 - n * 10
    const izquierda = centro + 4 + (n - 1) * 10
    diente(10 + n, derecha, y + 4, true)
    diente(20 + n, izquierda, y + 4, true)
    diente(40 + n, derecha, y + 24, false)
    diente(30 + n, izquierda, y + 24, false)
  }
  doc.setDrawColor(180).setLineWidth(0.2).line(centro + 1, y + 1, centro + 1, y + 41).line(centro - 84, y + 20.5, centro + 86, y + 20.5)
  let x = centro - 70
  for (const { color, letra, nombre } of Object.values(PIEZA).slice(1)) {
    doc.setDrawColor(90).setFillColor(...color).roundedRect(x, y + 46, 4, 4, 1, 1, "FD")
    doc.setFontSize(8).text(`${letra} = ${nombre}`, x + 5.5, y + 49.2)
    x += 29
  }
}

export async function fichaPdf(negocio: Negocio, e: Expediente, tratamientos: Tratamiento[] | null) {
  const hoja = await crearHoja(negocio, "FICHA CLÍNICA", `No. ${e.no_ficha} · ${fechaClinica(e.created_at)}`)
  const { doc, tabla } = hoja
  const negrita = (content: string) => ({ content, styles: { fontStyle: "bold" as const, fillColor: [243, 246, 250] as [number, number, number] } })
  const marcados = (items: readonly { key: string; label: string }[], v: Record<string, boolean>) =>
    items.filter((i) => v[i.key]).map((i) => i.label).join(", ") || "Ninguno marcado"

  seccion(hoja, "Datos del paciente")
  tabla({
    columnStyles: { 0: { cellWidth: 32 }, 2: { cellWidth: 32 } },
    body: [
      [negrita("Paciente"), e.paciente.nombre, negrita("Teléfono"), e.paciente.telefono ?? "-"],
      [negrita("Edad"), e.paciente.edad === null ? "-" : `${e.paciente.edad} años`, negrita("Sexo"), e.paciente.sexo ?? "-"],
      [negrita("Médico"), e.nombre_medico ?? "-", negrita("No. Cita"), e.no_cita ?? "-"],
      [negrita("Motivo de la consulta"), { content: e.motivo_consulta ?? "-", colSpan: 3 }],
    ],
  })
  seccion(hoja, "Historia clínica")
  tabla({
    columnStyles: { 0: { cellWidth: 48 } },
    body: [
      [negrita("Historia médica anterior"), marcados(HISTORIA_MEDICA, e.historia_medica)],
      [negrita("Historia odontológica anterior"), marcados(HISTORIA_ODONTOLOGICA, e.historia_odontologica)],
      [negrita("Dolor dentario"), e.dolor_dentario ?? "-"],
      [negrita("Otras"), e.otras ?? "-"],
      [negrita("Evaluación de la oclusión"), OCLUSIONES.find((o) => o.value === e.evaluacion_oclusion)?.label ?? "-"],
    ],
  })
  seccion(hoja, "Odontograma", 53)
  odontograma(hoja, e)
  tabla({
    columnStyles: { 0: { cellWidth: 48 } },
    body: [
      [negrita("Piezas marcadas"), e.odontograma.map((p) => `${p.id}: ${PIEZA[p.condition].nombre}`).join(", ") || "Ninguna"],
      [negrita("Observaciones"), e.observaciones ?? "-"],
    ],
  })
  if (tratamientos?.length) {
    seccion(hoja, "Plan de tratamientos")
    tabla(tablaTratamientos(tratamientos.map((t) => [t.no_tratamiento, formatoFecha(t.fecha_tratamiento), t.pieza ?? "-", t.tratamiento, dinero(t.valor)]),
      ["No.", "Fecha", "Pieza", "Tratamiento", "Valor"], tratamientos))
  }
  const y = hoja.espacio(22) + 16
  doc.setDrawColor(90).setLineWidth(0.3).line(25, y, 90, y).line(126, y, 191, y)
  doc.setFont("helvetica", "normal").setFontSize(9)
  doc.text("Firma del paciente", 57.5, y + 4.5, { align: "center" }).text("Firma del médico", 158.5, y + 4.5, { align: "center" })
  return terminar(doc)
}

export const sumar = (filas: { valor: number }[]) => filas.reduce((s, t) => s + Math.round(t.valor * 100), 0) / 100

function tablaTratamientos(body: RowInput[], encabezado: string[], filas: { valor: number }[]): UserOptions {
  const ultima = encabezado.length - 1
  return {
    head: [encabezado], body, showFoot: "lastPage",
    foot: [[{ content: "Total", colSpan: ultima, styles: { halign: "right" } }, { content: dinero(sumar(filas)), styles: { halign: "right" } }]],
    footStyles: { fillColor: [243, 246, 250], textColor: 30 },
    columnStyles: { [ultima]: { halign: "right", cellWidth: 24 } },
  }
}

export interface ResumenReporte { titulo: string; filas: [string, string | number][] }

export async function reportePdf(negocio: Negocio, periodo: string, resumenes: ResumenReporte[], citas: Cita[] | null, tratamientos: TratamientoReporte[] | null) {
  const hoja = await crearHoja(negocio, "REPORTE", periodo)
  for (const r of resumenes) {
    seccion(hoja, r.titulo)
    hoja.tabla({ body: r.filas, columnStyles: { 1: { halign: "right", cellWidth: 40 } } })
  }
  if (citas?.length) {
    seccion(hoja, "Detalle de citas", 20)
    hoja.tabla({
      head: [["No.", "Fecha", "Hora", "Paciente", "Consulta", "Doctor", "Estado"]],
      body: citas.map((c) => [c.no_cita, formatoFecha(c.fecha_cita), formatoHora(c.hora_inicio), c.paciente_nombre, c.tipo_consulta, c.doctor_nombre ?? "-", c.estado]),
    })
  }
  if (tratamientos?.length) {
    seccion(hoja, "Detalle de tratamientos", 20)
    hoja.tabla(tablaTratamientos(tratamientos.map((t) => [t.no_tratamiento, formatoFecha(t.fecha_tratamiento), t.expediente.paciente.nombre,
      t.expediente.nombre_medico ?? "-", t.pieza ?? "-", t.tratamiento, dinero(t.valor)]),
      ["No.", "Fecha", "Paciente", "Médico", "Pieza", "Tratamiento", "Valor"], tratamientos))
  }
  return terminar(hoja.doc)
}

/**
 * Abre el diálogo de impresión del navegador con el PDF. Los teléfonos y tablets no
 * pueden imprimir un PDF desde la página: ahí se descarga y devuelve false.
 */
export function imprimirPdf(doc: jsPDF, archivo: string): boolean {
  const { userAgent, maxTouchPoints } = navigator
  // El iPad se presenta como Mac, pero es táctil.
  if (/Android|iPhone|iPad/i.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) {
    doc.save(archivo)
    return false
  }
  document.getElementById("impresion")?.remove()
  const marco = document.createElement("iframe")
  marco.id = "impresion"
  marco.title = "Documento para imprimir"
  marco.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0"
  const url = URL.createObjectURL(doc.output("blob"))
  marco.onload = () => {
    marco.contentWindow?.focus()
    marco.contentWindow?.print()
    URL.revokeObjectURL(url)
  }
  marco.src = url
  document.body.append(marco)
  return true
}
