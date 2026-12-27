"use client"

import { useEffect, useSyncExternalStore } from "react"
import { NEGOCIO_BASE } from "@/lib/datos"
import { RUTA_BASE } from "@/lib/supabase"
import type { Negocio } from "@/lib/types"

// El nombre y el icono de la pestaña se recuerdan en el navegador: aparecen desde el primer
// momento, también antes de iniciar sesión, y al cambiarlos se actualizan las demás pestañas abiertas.
const CLAVES = { nombre: "sisca-pestana-nombre", icono: "sisca-pestana-icono" }
type Dato = keyof typeof CLAVES
const oyentes = new Set<() => void>()
const enMemoria: Record<Dato, string | null> = { nombre: null, icono: null }

function leer(dato: Dato) {
  try { return localStorage.getItem(CLAVES[dato]) } catch { return enMemoria[dato] }
}
function escribir(dato: Dato, valor: string | null) {
  if (valor === leer(dato)) return
  enMemoria[dato] = valor
  try {
    if (valor) localStorage.setItem(CLAVES[dato], valor)
    else localStorage.removeItem(CLAVES[dato])
  } catch {
    // Sin almacenamiento solo dura mientras la pestaña esté abierta.
  }
  oyentes.forEach((f) => f())
}
function suscribir(f: () => void) {
  oyentes.add(f)
  window.addEventListener("storage", f)
  return () => { oyentes.delete(f); window.removeEventListener("storage", f) }
}
const useDato = (dato: Dato) => useSyncExternalStore(suscribir, () => leer(dato), () => null)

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

/** Pone en la pestaña el nombre comercial y el logotipo de la clínica, o el icono de SISCA si no hay logotipo. */
export function usePestana(negocio: Negocio | null | undefined) {
  const nombre = negocio?.nombre_comercial
  const logo = negocio?.logo
  useEffect(() => { if (nombre) escribir("nombre", nombre) }, [nombre])
  useEffect(() => {
    if (logo === undefined) return
    if (!logo) return escribir("icono", null)
    let vigente = true
    cuadrar(logo).then((icono) => vigente && escribir("icono", icono), console.error)
    return () => { vigente = false }
  }, [logo])
}

export function Pestana() {
  const nombre = useDato("nombre")
  const icono = useDato("icono")
  return (
    <>
      <title>{nombre ?? NEGOCIO_BASE.nombre_comercial}</title>
      <link key={icono} rel="icon" href={icono ?? `${RUTA_BASE}/icon.svg`} />
      <link key={`apple-${icono}`} rel="apple-touch-icon" href={icono ?? `${RUTA_BASE}/apple-icon.png`} />
    </>
  )
}
