import { PanelControl } from "./panel"
import { obtenerCitas } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { obtenerSesion } from "@/lib/sesion"
import { createClient } from "@/lib/supabase/server"

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ "sin-permiso"?: string }> }) {
  const [sesion, parametros] = await Promise.all([obtenerSesion(), searchParams])
  if (!sesion || sesion.bloqueado) return null
  const supabase = await createClient()
  const [citas, estadisticas] = await Promise.all([
    sesion.permisos.includes("P006") ? obtenerCitas() : null,
    supabase.rpc("estadisticas_sistema"),
  ])
  return (
    <PanelControl citas={citas} hoy={hoyClinica()} estadisticas={estadisticas.data}
      sinPermiso={Boolean(parametros["sin-permiso"])} />
  )
}
