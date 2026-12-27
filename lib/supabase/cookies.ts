import type { CookieOptions } from "@supabase/ssr"

/** "0" cuando la persona no marcó "Recordarme": la sesión termina al cerrar el navegador. */
export const COOKIE_RECORDAR = "sisca_recordar"

export const opcionesBase: CookieOptions = {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith("http://"),
}

export function ajustarDuracion(options: CookieOptions, recordar: boolean): CookieOptions {
  // maxAge 0 borra la cookie: eso se respeta siempre.
  if (recordar || options.maxAge === 0) return options
  const { maxAge: _maxAge, expires: _expires, ...resto } = options
  return resto
}
