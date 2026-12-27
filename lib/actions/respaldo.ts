import type { Respaldo } from "@/lib/respaldo"
import { supabase } from "@/lib/supabase"
import type { Resultado } from "@/lib/types"
import { refrescar } from "@/lib/usar-datos"
import { explicar, fallo } from "./comun"

export async function obtenerRespaldo(): Promise<Respaldo> {
  const { data, error } = await supabase.rpc("exportar_respaldo")
  if (error) throw new Error(explicar(error))
  return data as Respaldo
}

export async function restaurarRespaldo(datos: Respaldo): Promise<Resultado> {
  const { error } = await supabase.rpc("restaurar_respaldo", { datos })
  if (error) {
    console.error("Restaurar:", error.code, error.message)
    if (error.code === "P0001") return fallo(error.message)
    return fallo(error.code ? "La copia tiene datos no válidos. No se cambió nada." : "No hay conexión con el servidor. Revisa los datos antes de repetir.")
  }
  refrescar()
  return { ok: true, mensaje: "Copia restaurada." }
}
