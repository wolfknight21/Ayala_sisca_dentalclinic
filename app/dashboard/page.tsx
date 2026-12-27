"use client"

import { useSearchParams } from "next/navigation"
import { useSesion } from "@/components/dashboard/contexto"
import { Cargando, ErrorCarga } from "@/components/shared/estados"
import { obtenerCitas, obtenerEstadisticas } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { useDatos } from "@/lib/usar-datos"
import { PanelControl } from "./panel"

export default function DashboardPage() {
  const { puede } = useSesion()
  const parametros = useSearchParams()
  const { datos, error, reintentar } = useDatos(() => Promise.all([puede("P006") ? obtenerCitas() : null, obtenerEstadisticas()]))
  if (error) return <ErrorCarga reintentar={reintentar} />
  if (!datos) return <Cargando />
  return <PanelControl citas={datos[0]} estadisticas={datos[1]} hoy={hoyClinica()} sinPermiso={parametros.has("sin-permiso")} />
}
