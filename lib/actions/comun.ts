import "server-only"
import { revalidatePath } from "next/cache"
import type { z } from "zod"
import type { Resultado } from "@/lib/types"

const SIN_PERMISO = "No tienes permiso para esta acción, o el registro ya no existe."

const RESTRICCIONES: Record<string, string> = {
  appointments_sin_choque: "Ese doctor ya tiene una cita en ese horario. Elige otra hora u otro doctor.",
  appointments_horario: "La hora de fin debe ser posterior a la hora de inicio.",
  treatments_record_id_fkey: "Este expediente tiene tratamientos registrados. Elimina primero los tratamientos.",
  clinical_records_no_cita_fkey: "No existe una cita con ese número.",
  user_roles_role_id_fkey: "Este rol está asignado a usuarios. Quítalo de ellos antes de eliminarlo.",
  profiles_usuario_key: "Ese nombre de usuario ya está en uso.",
  roles_codigo_key: "Ya existe un rol con ese código.",
  permissions_codigo_key: "Ya existe un permiso con ese código.",
}

export function explicar(error: { code?: string; message: string }): string {
  const conocida = Object.keys(RESTRICCIONES).find((r) => error.message.includes(r))
  if (conocida) return RESTRICCIONES[conocida]
  if (error.code === "P0001") return error.message
  if (error.code === "42501") return SIN_PERMISO
  console.error("Error de base de datos:", error.code, error.message)
  return "No se pudo guardar. Revisa los datos e inténtalo de nuevo."
}

export const fallo = (error: string): Resultado => ({ ok: false, error })

/** RLS no da error al editar o eliminar algo no permitido: solo afecta cero filas. */
export function resultadoFilas(
  r: { data: unknown[] | null; error: { code?: string; message: string } | null },
  mensaje: string,
): Resultado {
  if (r.error) return fallo(explicar(r.error))
  if (!r.data?.length) return fallo(SIN_PERMISO)
  revalidatePath("/dashboard", "layout")
  return { ok: true, mensaje }
}

export function validar<T>(esquema: z.ZodType<T>, datos: unknown): { datos: T } | { error: string } {
  const r = esquema.safeParse(datos)
  return r.success ? { datos: r.data } : { error: r.error.issues[0]?.message ?? "Datos no válidos." }
}
