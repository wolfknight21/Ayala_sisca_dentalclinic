"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { cerrarSesion } from "@/lib/actions/acceso"

const LIMITE = 30 * 60_000
const AVISO = 60_000
const CLAVE = "sisca_actividad"

/** Cierra la sesión tras 30 minutos sin uso. La actividad se comparte entre pestañas. */
export function CierreInactividad() {
  useEffect(() => {
    let avisado = false
    let cerrando = false
    let ultimo = 0
    const marcar = () => {
      const ahora = Date.now()
      if (cerrando || ahora - ultimo < 5000) return
      ultimo = ahora
      localStorage.setItem(CLAVE, String(ahora))
      if (avisado) toast.dismiss(CLAVE)
      avisado = false
    }
    const revisar = () => {
      const inactivo = Date.now() - Number(localStorage.getItem(CLAVE) ?? Date.now())
      if (inactivo >= LIMITE && !cerrando) {
        cerrando = true
        void cerrarSesion("inactividad")
      } else if (inactivo >= LIMITE - AVISO && !avisado) {
        avisado = true
        toast.warning("Tu sesión se cerrará en un minuto por inactividad.", { id: CLAVE, duration: AVISO })
      }
    }
    marcar()
    const eventos = ["pointerdown", "keydown", "scroll"] as const
    // Al volver a la pestaña, primero se revisa el tiempo transcurrido.
    const activo = () => { revisar(); marcar() }
    eventos.forEach((e) => window.addEventListener(e, activo, { passive: true }))
    document.addEventListener("visibilitychange", revisar)
    const reloj = setInterval(revisar, 15_000)
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, activo))
      document.removeEventListener("visibilitychange", revisar)
      clearInterval(reloj)
    }
  }, [])
  return null
}
