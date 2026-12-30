import { createClient } from "@supabase/supabase-js"

/** Carpeta donde se publica la app, por ejemplo "/Ayala_sisca_dentalclinic". */
export const RUTA_BASE = process.env.NEXT_PUBLIC_RUTA_BASE ?? ""

const RECORDAR = "sisca_recordar"

/** Con "Recordarme" la sesión se guarda en el equipo; sin él, solo mientras la pestaña siga abierta. */
export const recordarSesion = (si: boolean) =>
  si ? localStorage.setItem(RECORDAR, "1") : localStorage.removeItem(RECORDAR)

const almacen = {
  getItem: (k: string) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem(k: string, v: string) {
    const [usar, otro] = localStorage.getItem(RECORDAR) ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
    usar.setItem(k, v)
    otro.removeItem(k)
  },
  removeItem(k: string) {
    sessionStorage.removeItem(k)
    localStorage.removeItem(k)
  },
}

/** Espacio privado de Storage con las fotos y radiografías. */
export const ESPACIO_IMAGENES = "imagenes-clinicas"

export const CLAVE_SESION = "sisca-sesion"
export const olvidarSesion = () => almacen.removeItem(CLAVE_SESION)

/**
 * Cliente con la sesión de quien usa la app. La clave es pública a propósito:
 * lo que cada persona puede ver o cambiar lo deciden las reglas RLS de la base.
 */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      storageKey: CLAVE_SESION, flowType: "implicit",
      ...(typeof window === "undefined" ? { persistSession: false, autoRefreshToken: false } : { storage: almacen }),
    },
  },
)
