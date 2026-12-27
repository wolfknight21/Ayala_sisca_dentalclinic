// Crear, editar y eliminar cuentas de acceso. Es lo único que necesita la clave
// secreta, así que se ejecuta en Supabase y la clave nunca llega al navegador.
import { createClient } from "npm:@supabase/supabase-js@2"
import { z } from "npm:zod@4"

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}
const SIN_FIN = "876000h"
type ErrorBd = { code?: string; message: string }

const responder = (cuerpo: unknown) => Response.json(cuerpo, { headers: CORS })
const fallo = (error: string) => responder({ ok: false, error })
/** El navegador traduce estos errores igual que los demás de la base de datos. */
const falloBd = ({ code, message }: ErrorBd) => responder({ ok: false, bd: { code, message } })

const texto = (max = 200) => z.string().trim().max(max, "Un campo es demasiado largo.")
const Entrada = z.discriminatedUnion("accion", [
  z.object({
    accion: z.literal("guardar"),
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
  }),
  z.object({ accion: z.literal("eliminar"), id: z.uuid() }),
])

function explicarCuenta(error: ErrorBd): string {
  if (error.code === "email_exists") return "Ya existe un usuario con ese correo."
  if (error.code === "weak_password") return "La contraseña es demasiado débil. Usa al menos 8 caracteres variados."
  if (error.code === "email_address_invalid" || error.code === "validation_failed") return "El correo no es válido."
  console.error("Supabase Auth:", error.code, error.message)
  return "Supabase rechazó el cambio de la cuenta de acceso."
}

function claveSecreta(): string {
  const nuevas = Deno.env.get("SUPABASE_SECRET_KEYS")
  const clave = nuevas ? Object.values(JSON.parse(nuevas) as Record<string, string>)[0] : undefined
  return clave ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS })
  const autorizacion = req.headers.get("authorization") ?? ""
  const publica = req.headers.get("apikey") ?? ""
  const url = Deno.env.get("SUPABASE_URL")!
  const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } }
  // Con la sesión de quien lo pide: la base comprueba sus permisos.
  const yo = createClient(url, publica, { ...sinSesion, global: { headers: { Authorization: autorizacion } } })
  const { data: quien } = await yo.auth.getUser(autorizacion.replace(/^Bearer /i, ""))
  const { data: sesion } = quien.user ? await yo.rpc("mi_sesion") : { data: null }
  if (!sesion || sesion.bloqueado || !sesion.permisos.includes("P001")) return fallo("No tienes permiso para gestionar usuarios.")

  const leido = Entrada.safeParse(await req.json().catch(() => null))
  if (!leido.success) return fallo(leido.error.issues[0]?.message ?? "Datos no válidos.")
  const admin = createClient(url, claveSecreta(), sinSesion)
  const puedeGestionar = async (uid: string) => (await yo.rpc("puede_gestionar_usuario", { uid })).data === true

  if (leido.data.accion === "eliminar") {
    const { id } = leido.data
    if (id === sesion.id) return fallo("No puedes eliminar tu propia cuenta.")
    if (!(await puedeGestionar(id))) return fallo("No puedes eliminar a un usuario con más permisos que tú.")
    const { error } = await admin.auth.admin.deleteUser(id)
    if (error) return fallo(explicarCuenta(error))
    // La cuenta se borra con la clave del servidor: se anota quién lo pidió.
    await admin.from("audit_log")
      .update({ usuario_id: sesion.id, usuario_email: sesion.email })
      .eq("tabla", "profiles").eq("registro_id", id).eq("accion", "ELIMINAR").is("usuario_id", null)
    return responder({ ok: true, mensaje: "Usuario eliminado." })
  }

  const { accion: _, id, email, contrasena, roles, ...perfil } = leido.data
  if (!id) {
    if (!contrasena) return fallo("Indica una contraseña para el usuario nuevo.")
    const { data, error } = await admin.auth.admin.createUser({
      email, password: contrasena, email_confirm: true,
      user_metadata: { nombre: perfil.nombre, apellido: perfil.apellido },
      ...(perfil.bloqueado ? { ban_duration: SIN_FIN } : {}),
    })
    if (error) return fallo(explicarCuenta(error))
    const r = await yo.rpc("guardar_perfil", { uid: data.user.id, datos: perfil, roles_nuevos: roles })
    if (r.error) {
      await admin.auth.admin.deleteUser(data.user.id)
      return falloBd(r.error)
    }
    return responder({ ok: true, mensaje: `Usuario ${email} creado.` })
  }

  if (id === sesion.id && perfil.bloqueado) return fallo("No puedes bloquear tu propia cuenta.")
  if (!(await puedeGestionar(id))) return fallo("No puedes modificar a un usuario con más permisos que tú.")
  const { data: actual } = await yo.from("profiles").select("email, bloqueado").eq("id", id).maybeSingle()
  if (!actual) return fallo("El usuario ya no existe.")
  const r = await yo.rpc("guardar_perfil", { uid: id, datos: perfil, roles_nuevos: roles })
  if (r.error) return falloBd(r.error)

  const cuenta = {
    ...(email !== actual.email.toLowerCase() ? { email, email_confirm: true } : {}),
    ...(contrasena ? { password: contrasena } : {}),
    ...(perfil.bloqueado !== actual.bloqueado ? { ban_duration: perfil.bloqueado ? SIN_FIN : "none" } : {}),
  }
  if (Object.keys(cuenta).length) {
    const { error } = await admin.auth.admin.updateUserById(id, cuenta)
    if (error) return fallo(`Los datos y roles se guardaron, pero no el acceso: ${explicarCuenta(error)}`)
    if (contrasena) {
      await admin.from("audit_log").insert({
        tabla: "profiles", registro_id: id, registro_codigo: email, accion: "CONTRASEÑA",
        usuario_id: sesion.id, usuario_email: sesion.email,
      })
    }
  }
  return responder({ ok: true, mensaje: `Usuario ${email} guardado.` })
})
