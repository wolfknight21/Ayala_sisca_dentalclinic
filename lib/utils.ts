import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Compara sin mayúsculas ni tildes: "maria" encuentra "María". */
export function contiene(texto: string | null | undefined, busqueda: string): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  return n(texto ?? "").includes(n(busqueda.trim()))
}

export function dinero(valor: number): string {
  return valor.toLocaleString("es-GT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Descarga un CSV que Excel abre con tildes correctas. */
export function descargarCsv(nombre: string, encabezados: string[], filas: (string | number | null)[][]) {
  const celda = (v: string | number | null) => {
    let s = String(v ?? "")
    // Evita que Excel ejecute como fórmula un texto escrito por alguien.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return `"${s.replace(/"/g, '""')}"`
  }
  const csv = "\uFEFF" + [encabezados, ...filas].map((f) => f.map(celda).join(",")).join("\r\n")
  descargar(`${nombre}.csv`, new Blob([csv], { type: "text/csv;charset=utf-8" }))
}

export function descargar(nombre: string, contenido: Blob) {
  const url = URL.createObjectURL(contenido)
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}
