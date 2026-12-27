import { olvidarSesion, recordarSesion, RUTA_BASE, supabase } from "@/lib/supabase"
import type { Resultado, Sesion } from "@/lib/types"

const BLOQUEADO = "Tu usuario está bloqueado. Comunícate con el administrador."
const DEMASIADOS = "Demasiados intentos. Espera unos minutos y vuelve a probar."

/** Por qué se cerró la sesión, para explicarlo en la pantalla de inicio. */
export const MOTIVO = "sisca_motivo"

export async function obtenerSesion(): Promise<Sesion | null> {
  const { data, error } = await supabase.rpc("mi_sesion")
  if (error) throw new Error(error.message)
  return data as Sesion | null
}

export async function iniciarSesion(email: string, contrasena: string, recordar: boolean): Promise<Resultado> {
  recordarSesion(recordar)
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
  sessionStorage.removeItem(MOTIVO)
  return { ok: true }
}

/** Carga la página de nuevo, para que no queden datos de pacientes en memoria. */
export const irAlInicio = () => window.location.replace(`${RUTA_BASE}/`)

export async function cerrarSesion(motivo?: "inactividad") {
  if (motivo) sessionStorage.setItem(MOTIVO, motivo)
  else sessionStorage.removeItem(MOTIVO)
  try {
    await supabase.auth.signOut({ scope: "local" })
  } finally {
    // También sin internet: la sesión se borra de este equipo.
    olvidarSesion()
    irAlInicio()
  }
}

export async function pedirRecuperacion(email: string): Promise<Resultado> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}${RUTA_BASE}/auth/nueva-contrasena/`,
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
  const { error } = await supabase.auth.updateUser({ password: contrasena })
  if (!error) return { ok: true }
  if (error.code === "same_password") return { ok: false, error: "Usa una contraseña distinta de la actual." }
  if (error.code === "weak_password") return { ok: false, error: "La contraseña es demasiado débil." }
  if (error.code === "reauthentication_needed")
    return { ok: false, error: "Por seguridad, cierra sesión y usa \"¿Olvidaste tu contraseña?\"." }
  console.error("Cambio de contraseña:", error.code, error.message)
  return { ok: false, error: "No se pudo cambiar la contraseña. Pide un enlace nuevo." }
}
