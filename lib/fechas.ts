/** Hora local de la clínica. Las fechas se manejan como texto AAAA-MM-DD para que nunca cambien de día. */
export const ZONA_HORARIA = "America/Guatemala"

export function hoyClinica(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date())
}

export function formatoFecha(fecha: string): string {
  const [a, m, d] = fecha.slice(0, 10).split("-")
  return `${d}/${m}/${a}`
}

export function formatoFechaHora(iso: string): string {
  return new Intl.DateTimeFormat("es-GT", {
    timeZone: ZONA_HORARIA, dateStyle: "short", timeStyle: "short",
  }).format(new Date(iso))
}

export function fechaClinica(iso: string): string {
  return formatoFecha(new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date(iso)))
}

export const formatoHora = (hora: string) => hora.slice(0, 5)

const aTexto = (d: Date) => d.toISOString().slice(0, 10)

/** Semana de domingo a sábado que contiene la fecha. */
export function rangoSemana(fecha: string): [string, string] {
  const d = new Date(`${fecha}T00:00:00Z`)
  const inicio = new Date(d)
  inicio.setUTCDate(d.getUTCDate() - d.getUTCDay())
  const fin = new Date(inicio)
  fin.setUTCDate(inicio.getUTCDate() + 6)
  return [aTexto(inicio), aTexto(fin)]
}

export type Periodo = "dia" | "semana" | "mes"

export function enPeriodo(fecha: string, periodo: Periodo, hoy: string): boolean {
  if (periodo === "dia") return fecha === hoy
  if (periodo === "mes") return fecha.slice(0, 7) === hoy.slice(0, 7)
  const [inicio, fin] = rangoSemana(hoy)
  return fecha >= inicio && fecha <= fin
}
