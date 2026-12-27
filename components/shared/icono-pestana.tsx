"use client"

import { useEffect, useSyncExternalStore } from "react"
import { RUTA_BASE } from "@/lib/supabase"

// El icono se recuerda en el navegador: aparece desde el primer momento, también antes
// de iniciar sesión, y al cambiarlo se actualizan las demás pestañas abiertas.
const CLAVE = "sisca-icono"
const oyentes = new Set<() => void>()
let enMemoria: string | null = null

function leer() {
  try { return localStorage.getItem(CLAVE) } catch { return enMemoria }
}
function escribir(icono: string | null) {
  if (icono === leer()) return
  enMemoria = icono
  try {
    if (icono) localStorage.setItem(CLAVE, icono)
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin almacenamiento el icono solo dura mientras la pestaña esté abierta.
  }
  oyentes.forEach((f) => f())
}
function suscribir(f: () => void) {
  oyentes.add(f)
  window.addEventListener("storage", f)
  return () => { oyentes.delete(f); window.removeEventListener("storage", f) }
}

/** Centra el logotipo en un cuadrado: los navegadores deforman los iconos que no lo son. */
async function cuadrar(logo: string): Promise<string> {
  const img = new Image()
  img.src = logo
  await img.decode()
  const LADO = 128
  const escala = LADO / Math.max(img.naturalWidth, img.naturalHeight)
  const ancho = img.naturalWidth * escala
  const alto = img.naturalHeight * escala
  const lienzo = document.createElement("canvas")
  lienzo.width = lienzo.height = LADO
  lienzo.getContext("2d")!.drawImage(img, (LADO - ancho) / 2, (LADO - alto) / 2, ancho, alto)
  return lienzo.toDataURL("image/png")
}

/** Usa el logotipo guardado de la clínica como icono de la pestaña, o el de SISCA si no hay. */
export function useIconoPestana(logo: string | null | undefined) {
  useEffect(() => {
    if (logo === undefined) return
    if (!logo) return escribir(null)
    let vigente = true
    cuadrar(logo).then((icono) => vigente && escribir(icono), console.error)
    return () => { vigente = false }
  }, [logo])
}

export function IconoPestana() {
  const icono = useSyncExternalStore(suscribir, leer, () => null)
  return (
    <>
      <link key={icono} rel="icon" href={icono ?? `${RUTA_BASE}/icon.svg`} />
      <link key={`apple-${icono}`} rel="apple-touch-icon" href={icono ?? `${RUTA_BASE}/apple-icon.png`} />
    </>
  )
}
