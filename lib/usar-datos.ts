"use client"

import { useCallback, useEffect, useRef, useState } from "react"

const oyentes = new Set<() => void>()

/** Vuelve a pedir los datos de la pantalla después de guardar un cambio. */
export const refrescar = () => oyentes.forEach((f) => f())

/** Carga datos al abrir la pantalla, al cambiar la clave y cada vez que algo se guarda. */
export function useDatos<T>(cargar: () => Promise<T>, clave = "") {
  const [estado, setEstado] = useState<{ clave: string; datos?: T; error?: boolean }>({ clave })
  const ultima = useRef(cargar)
  const turno = useRef(0)
  useEffect(() => { ultima.current = cargar })

  const pedir = useCallback(async () => {
    const mio = ++turno.current
    try {
      const datos = await ultima.current()
      if (mio === turno.current) setEstado({ clave, datos })
    } catch (e) {
      console.error(e)
      // Si ya había datos en pantalla se conservan.
      if (mio === turno.current) setEstado((a) => (a.clave === clave && a.datos !== undefined ? a : { clave, error: true }))
    }
  }, [clave])

  useEffect(() => {
    void pedir()
    oyentes.add(pedir)
    return () => { oyentes.delete(pedir); turno.current++ }
  }, [pedir])

  const vigente = estado.clave === clave
  return {
    datos: vigente ? estado.datos : undefined,
    error: vigente && !!estado.error,
    reintentar: () => { setEstado({ clave }); void pedir() },
  }
}
