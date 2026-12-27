import "server-only"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { ajustarDuracion, COOKIE_RECORDAR, opcionesBase } from "./cookies"

/** Cliente con la sesión de quien usa la app. Todas las consultas pasan por las reglas RLS. */
export async function createClient(recordarForzado?: boolean) {
  const almacen = await cookies()
  const recordar = recordarForzado ?? almacen.get(COOKIE_RECORDAR)?.value !== "0"

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: opcionesBase,
      cookies: {
        getAll: () => almacen.getAll(),
        setAll(lista) {
          try {
            lista.forEach(({ name, value, options }) =>
              almacen.set(name, value, ajustarDuracion(options, recordar)),
            )
          } catch {
            // Los componentes de servidor no pueden escribir cookies; proxy.ts renueva la sesión.
          }
        },
      },
    },
  )
}
