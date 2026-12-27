import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { ajustarDuracion, COOKIE_RECORDAR, opcionesBase } from "@/lib/supabase/cookies"

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const recordar = request.cookies.get(COOKIE_RECORDAR)?.value !== "0"

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: opcionesBase,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(lista) {
          lista.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          lista.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, ajustarDuracion(options, recordar)),
          )
        },
      },
    },
  )

  // getUser() valida la sesión y la renueva si hace falta.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const ruta = request.nextUrl.pathname
  const redirigir = (destino: string) => {
    const r = NextResponse.redirect(new URL(destino, request.url))
    response.cookies.getAll().forEach((c) => r.cookies.set(c))
    return r
  }

  if (!user && (ruta.startsWith("/dashboard") || ruta === "/auth/nueva-contrasena")) return redirigir("/")
  if (user && ruta === "/") return redirigir("/dashboard")
  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}
