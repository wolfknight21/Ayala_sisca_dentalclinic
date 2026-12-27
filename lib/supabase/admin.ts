import "server-only"
import { createClient } from "@supabase/supabase-js"

/**
 * Cliente con la clave secreta. Ignora las reglas RLS: se usa solo para administrar
 * cuentas de acceso, y siempre después de comprobar los permisos de quien lo pide.
 */
export function createAdminClient() {
  const clave = process.env.SUPABASE_SECRET_KEY
  if (!clave) return null
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
