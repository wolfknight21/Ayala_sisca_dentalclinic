import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get("code")
  // Solo destinos conocidos: evita redirecciones a sitios ajenos.
  const destino = searchParams.get("next") === "/auth/nueva-contrasena" ? "/auth/nueva-contrasena" : "/dashboard"

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return redirigir(request, destino)
  }
  return redirigir(request, "/auth/error")
}

function redirigir(request: NextRequest, ruta: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host
  const protocolo = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "")
  return NextResponse.redirect(`${protocolo}://${host}${ruta}`)
}
