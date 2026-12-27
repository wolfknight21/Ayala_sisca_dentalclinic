"use client"

import { useSearchParams } from "next/navigation"
import { Modulo } from "@/components/dashboard/modulo"
import { obtenerCitas, obtenerTratamientosReporte } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { ReportesCliente } from "./cliente"

const esFecha = (v: string | null): v is string =>
  !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v)

export default function Page() {
  const p = useSearchParams()
  const hoy = hoyClinica()
  const [d, h] = [p.get("desde"), p.get("hasta")]
  const [desde, hasta] = [esFecha(d) ? d : `${hoy.slice(0, 7)}-01`, esFecha(h) ? h : hoy].sort()
  const clave = `${desde}/${hasta}`
  return (
    <Modulo permiso="P010" clave={clave}
      // Cada rol ve solo los reportes de las áreas que ya puede consultar.
      cargar={(puede) => Promise.all([
        puede("P006") ? obtenerCitas({ desde, hasta }) : null,
        puede("P009") ? obtenerTratamientosReporte({ desde, hasta }) : null,
      ])}>
      {([citas, tratamientos]) => (
        <ReportesCliente key={clave} rango={{ desde, hasta }} hoy={hoy} citas={citas} tratamientos={tratamientos} />
      )}
    </Modulo>
  )
}
