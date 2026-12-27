"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { obtenerSesion } from "@/lib/sesion"
import type { Resultado } from "@/lib/types"
import { explicar, fallo, resultadoFilas, validar } from "./comun"

const FALTA_CLAVE = "Falta configurar SUPABASE_SECRET_KEY en el servidor para administrar cuentas."
const texto = (max = 200) => z.string().trim().max(max, "Un campo es demasiado largo.")

function explicarCuenta(error: { code?: string; message: string }): string {
  if (error.code === "email_exists") return "Ya existe un usuario con ese correo."
  if (error.code === "weak_password") return "La contraseña es demasiado débil. Usa al menos 8 caracteres variados."
  if (error.code === "email_address_invalid" || error.code === "validation_failed") return "El correo no es válido."
  console.error("Error de Supabase Auth:", error.code, error.message)
  return "Supabase rechazó el cambio de la cuenta de acceso."
}

const esquemaUsuario = z.object({
  id: z.uuid().nullable(),
  nombre: texto().min(1, "Indica el nombre."),
  apellido: texto().min(1, "Indica el apellido."),
  telefono: texto(30),
  email: z.email("El correo no es válido.").transform((v) => v.toLowerCase()),
  direccion: texto(300),
  usuario: texto(60),
  bloqueado: z.boolean(),
  contrasena: z.union([z.literal(""), z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").max(72, "La contraseña es demasiado larga.")]),
  roles: z.array(z.uuid()),
})

export async function guardarUsuario(entrada: z.input<typeof esquemaUsuario>): Promise<Resultado> {
  const v = validar(esquemaUsuario, entrada)
  if ("error" in v) return fallo(v.error)
  const { id, email, contrasena, roles, ...perfil } = v.datos

  const sesion = await obtenerSesion()
  if (!sesion?.permisos.includes("P001")) return fallo("No tienes permiso para gestionar usuarios.")
  const admin = createAdminClient()
  if (!admin) return fallo(FALTA_CLAVE)
  const supabase = await createClient()

  if (!id) {
    if (!contrasena) return fallo("Indica una contraseña para el usuario nuevo.")
    const { data, error } = await admin.auth.admin.createUser({
      email, password: contrasena, email_confirm: true,
      user_metadata: { nombre: perfil.nombre, apellido: perfil.apellido },
      ...(perfil.bloqueado ? { ban_duration: "876000h" } : {}),
    })
    if (error) return fallo(explicarCuenta(error))
    // Con la sesión de quien crea: la base valida que pueda otorgar esos roles.
    const r = await supabase.rpc("guardar_perfil", { uid: data.user.id, datos: perfil, roles_nuevos: roles })
    if (r.error) {
      await admin.auth.admin.deleteUser(data.user.id)
      return fallo(explicar(r.error))
    }
    revalidatePath("/dashboard", "layout")
    return { ok: true, mensaje: `Usuario ${email} creado.` }
  }

  if (id === sesion.id && perfil.bloqueado) return fallo("No puedes bloquear tu propia cuenta.")
  const { data: puede } = await supabase.rpc("puede_gestionar_usuario", { uid: id })
  if (!puede) return fallo("No puedes modificar a un usuario con más permisos que tú.")
  const { data: actual } = await supabase.from("profiles").select("email, bloqueado").eq("id", id).maybeSingle()
  if (!actual) return fallo("El usuario ya no existe.")

  const r = await supabase.rpc("guardar_perfil", { uid: id, datos: perfil, roles_nuevos: roles })
  if (r.error) return fallo(explicar(r.error))

  const cuenta = {
    ...(email !== actual.email.toLowerCase() ? { email, email_confirm: true } : {}),
    ...(contrasena ? { password: contrasena } : {}),
    ...(perfil.bloqueado !== actual.bloqueado ? { ban_duration: perfil.bloqueado ? "876000h" : "none" } : {}),
  }
  if (Object.keys(cuenta).length) {
    const { error } = await admin.auth.admin.updateUserById(id, cuenta)
    if (error) {
      revalidatePath("/dashboard", "layout")
      return fallo(`Los datos y roles se guardaron, pero no el acceso: ${explicarCuenta(error)}`)
    }
    if (contrasena) {
      await admin.from("audit_log").insert({
        tabla: "profiles", registro_id: id, registro_codigo: email, accion: "CONTRASEÑA",
        usuario_id: sesion.id, usuario_email: sesion.email,
      })
    }
  }
  revalidatePath("/dashboard", "layout")
  return { ok: true, mensaje: `Usuario ${email} guardado.` }
}

export async function eliminarUsuario(id: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success) return fallo("Usuario no válido.")
  const sesion = await obtenerSesion()
  if (!sesion?.permisos.includes("P001")) return fallo("No tienes permiso para gestionar usuarios.")
  if (id === sesion.id) return fallo("No puedes eliminar tu propia cuenta.")
  const admin = createAdminClient()
  if (!admin) return fallo(FALTA_CLAVE)
  const supabase = await createClient()
  const { data: puede } = await supabase.rpc("puede_gestionar_usuario", { uid: id })
  if (!puede) return fallo("No puedes eliminar a un usuario con más permisos que tú.")

  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) return fallo(explicarCuenta(error))
  // La cuenta se borra con la clave del servidor: se anota quién lo pidió.
  await admin.from("audit_log")
    .update({ usuario_id: sesion.id, usuario_email: sesion.email })
    .eq("tabla", "profiles").eq("registro_id", id).eq("accion", "ELIMINAR").is("usuario_id", null)
  revalidatePath("/dashboard", "layout")
  return { ok: true, mensaje: "Usuario eliminado." }
}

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
  const supabase = await createClient()
  const { error } = await supabase.rpc("guardar_rol", { datos, permisos })
  if (error) return fallo(explicar(error))
  revalidatePath("/dashboard", "layout")
  return { ok: true, mensaje: `Rol ${datos.nombre} guardado.` }
}

export async function eliminarRol(id: string): Promise<Resultado> {
  const supabase = await createClient()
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
  const supabase = await createClient()
  const r = id
    ? await supabase.from("permissions").update(fila).eq("id", id).select("id")
    : await supabase.from("permissions").insert(fila).select("id")
  return resultadoFilas(r, `Permiso ${fila.codigo} guardado.`)
}

export async function eliminarPermiso(id: string): Promise<Resultado> {
  const supabase = await createClient()
  return resultadoFilas(await supabase.from("permissions").delete().eq("id", id).select("id"), "Permiso eliminado.")
}

const opcional = (max: number) => texto(max).transform((v) => v || null)
const esquemaNegocio = z.object({
  nombre_comercial: texto(100).min(1, "Indica el nombre comercial."),
  direccion: opcional(300),
  telefono: opcional(30),
  correo_soporte: z.union([z.literal("").transform(() => null), z.email("El correo de soporte no es válido.")]),
  moneda: texto(5).min(1, "Indica el símbolo de la moneda."),
  logo: z.string().max(400_000, "El logotipo es demasiado grande.")
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, "Usa una imagen PNG, JPG o WebP.").nullable(),
})

export async function guardarNegocio(entrada: z.input<typeof esquemaNegocio>): Promise<Resultado> {
  const v = validar(esquemaNegocio, entrada)
  if ("error" in v) return fallo(v.error)
  const supabase = await createClient()
  return resultadoFilas(
    await supabase.from("business_settings").update(v.datos).eq("id", true).select("id"),
    "Configuración guardada.",
  )
}
