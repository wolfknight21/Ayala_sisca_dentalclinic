import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { Negocio, Sesion } from "@/lib/types"

export const obtenerSesion = cache(async (): Promise<Sesion | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("mi_sesion")
  if (error) console.error("mi_sesion:", error.code, error.message)
  return (data as Sesion | null) ?? null
})

/** Para páginas: devuelve la sesión o regresa al panel si falta el permiso. */
export async function exigirPermiso(codigo: string): Promise<Sesion> {
  const sesion = await obtenerSesion()
  if (!sesion) redirect("/")
  if (sesion.bloqueado || !sesion.permisos.includes(codigo)) redirect("/dashboard?sin-permiso=1")
  return sesion
}

export const obtenerNegocio = cache(async (): Promise<Negocio> => {
  const supabase = await createClient()
  const { data } = await supabase
    .from("business_settings")
    .select("nombre_comercial, direccion, telefono, correo_soporte, moneda, logo")
    .maybeSingle()
  return (
    data ?? {
      nombre_comercial: "Clínica Dental Ayala", direccion: null, telefono: null,
      correo_soporte: null, moneda: "Q", logo: null,
    }
  )
})
