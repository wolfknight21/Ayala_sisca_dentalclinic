"use server"

import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { COOKIE_RECORDAR, opcionesBase } from "@/lib/supabase/cookies"
import { createClient } from "@/lib/supabase/server"
import type { Resultado, Sesion } from "@/lib/types"

const BLOQUEADO = "Tu usuario está bloqueado. Comunícate con el administrador."
const DEMASIADOS = "Demasiados intentos. Espera unos minutos y vuelve a probar."

export async function iniciarSesion(email: string, contrasena: string, recordar: boolean): Promise<Resultado> {
  const almacen = await cookies()
  almacen.set(COOKIE_RECORDAR, recordar ? "1" : "0", {
    ...opcionesBase, ...(recordar ? { maxAge: 60 * 60 * 24 * 365 } : {}),
  })
  const supabase = await createClient(recordar)
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: contrasena })
  if (error) {
    if (error.code === "user_banned") return { ok: false, error: BLOQUEADO }
    if (error.status === 429) return { ok: false, error: DEMASIADOS }
    if (error.code === "invalid_credentials")
      return { ok: false, error: "Credenciales incorrectas. Por favor verifica tu correo y contraseña." }
    console.error("Inicio de sesión:", error.code, error.message)
    return { ok: false, error: "Error al iniciar sesión. Por favor intenta de nuevo." }
  }
  const { data } = await supabase.rpc("mi_sesion")
  if ((data as Sesion | null)?.bloqueado) {
    await supabase.auth.signOut({ scope: "local" })
    return { ok: false, error: BLOQUEADO }
  }
  return { ok: true }
}

export async function cerrarSesion(motivo?: "inactividad") {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: "local" })
  redirect(motivo ? `/?motivo=${motivo}` : "/")
}

export async function pedirRecuperacion(email: string): Promise<Resultado> {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host")
  const protocolo = h.get("x-forwarded-proto") ?? "http"
  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${protocolo}://${host}/auth/callback?next=/auth/nueva-contrasena`,
  })
  if (error?.status === 429) return { ok: false, error: DEMASIADOS }
  if (error) {
    console.error("Recuperación:", error.code, error.message)
    return { ok: false, error: "No se pudo enviar el correo. Intenta más tarde." }
  }
  // Mismo mensaje exista o no la cuenta, para no revelar quién está registrado.
  return { ok: true, mensaje: "Si el correo está registrado, recibirás un enlace para crear una contraseña nueva." }
}

export async function cambiarContrasena(contrasena: string): Promise<Resultado> {
  if (contrasena.length < 8) return { ok: false, error: "La contraseña debe tener al menos 8 caracteres." }
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: contrasena })
  if (!error) return { ok: true }
  if (error.code === "same_password") return { ok: false, error: "Usa una contraseña distinta de la actual." }
  if (error.code === "weak_password") return { ok: false, error: "La contraseña es demasiado débil." }
  if (error.code === "reauthentication_needed")
    return { ok: false, error: "Por seguridad, cierra sesión y usa \"¿Olvidaste tu contraseña?\"." }
  console.error("Cambio de contraseña:", error.code, error.message)
  return { ok: false, error: "No se pudo cambiar la contraseña. Pide un enlace nuevo." }
}
