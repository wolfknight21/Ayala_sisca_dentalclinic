import { z } from "zod"
import { supabase } from "@/lib/supabase"
import type { Resultado } from "@/lib/types"
import { refrescar } from "@/lib/usar-datos"
import { explicar, fallo, resultadoFilas, validar } from "./comun"

const texto = (max = 200) => z.string().trim().max(max, "Un campo es demasiado largo.")

export interface DatosUsuario {
  id: string | null
  nombre: string
  apellido: string
  telefono: string
  email: string
  direccion: string
  usuario: string
  bloqueado: boolean
  contrasena: string
  roles: string[]
}

/** Las cuentas se administran en la función "usuarios" de Supabase, que valida los datos y los permisos. */
async function pedirUsuarios(cuerpo: object): Promise<Resultado> {
  const { data, error } = await supabase.functions.invoke("usuarios", { body: cuerpo })
  if (error) {
    console.error("Función usuarios:", error)
    return fallo(error.context?.status === 404
      ? "Falta activar la función \"usuarios\" en Supabase para administrar cuentas."
      : "No se pudo completar. Revisa tu internet e inténtalo de nuevo.")
  }
  // También tras un fallo: los datos pudieron guardarse en parte.
  refrescar()
  return data.bd ? fallo(explicar(data.bd)) : data
}

export const guardarUsuario = (datos: DatosUsuario) => pedirUsuarios({ accion: "guardar", ...datos })
export const eliminarUsuario = (id: string) => pedirUsuarios({ accion: "eliminar", id })

const esquemaRol = z.object({
  id: z.uuid().nullable(),
  codigo: texto(20).min(1, "Indica el código."),
  nombre: texto().min(1, "Indica el nombre."),
  descripcion: texto(500),
  permisos: z.array(z.uuid()),
})

export async function guardarRol(entrada: z.input<typeof esquemaRol>): Promise<Resultado> {
  const v = validar(esquemaRol, entrada)
  if ("error" in v) return fallo(v.error)
  const { permisos, ...datos } = v.datos
  const { error } = await supabase.rpc("guardar_rol", { datos, permisos })
  if (error) return fallo(explicar(error))
  refrescar()
  return { ok: true, mensaje: `Rol ${datos.nombre} guardado.` }
}

export async function eliminarRol(id: string): Promise<Resultado> {
  return resultadoFilas(await supabase.from("roles").delete().eq("id", id).select("id"), "Rol eliminado.")
}

const esquemaPermiso = z.object({
  id: z.uuid().nullable(),
  codigo: texto(20).min(1, "Indica el código.").transform((v) => v.toUpperCase()),
  nombre: texto().min(1, "Indica el nombre."),
  descripcion: texto(500),
  activo: z.boolean(),
})

export async function guardarPermiso(entrada: z.input<typeof esquemaPermiso>): Promise<Resultado> {
  const v = validar(esquemaPermiso, entrada)
  if ("error" in v) return fallo(v.error)
  const { id, ...fila } = v.datos
  const r = id
    ? await supabase.from("permissions").update(fila).eq("id", id).select("id")
    : await supabase.from("permissions").insert(fila).select("id")
  return resultadoFilas(r, `Permiso ${fila.codigo} guardado.`)
}

export async function eliminarPermiso(id: string): Promise<Resultado> {
  return resultadoFilas(await supabase.from("permissions").delete().eq("id", id).select("id"), "Permiso eliminado.")
}

const opcional = (max: number) => texto(max).transform((v) => v || null)
const esquemaNegocio = z.object({
  nombre_comercial: texto(100).min(1, "Indica el nombre comercial."),
  direccion: opcional(300),
  telefono: opcional(30),
  correo_soporte: z.union([z.literal("").transform(() => null), z.email("El correo de soporte no es válido.")]),
  logo: z.string().max(400_000, "El logotipo es demasiado grande.")
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, "Usa una imagen PNG, JPG o WebP.").nullable(),
})

export async function guardarNegocio(entrada: z.input<typeof esquemaNegocio>): Promise<Resultado> {
  const v = validar(esquemaNegocio, entrada)
  if ("error" in v) return fallo(v.error)
  return resultadoFilas(
    await supabase.from("business_settings").update(v.datos).eq("id", true).select("id"),
    "Configuración guardada.",
  )
}
