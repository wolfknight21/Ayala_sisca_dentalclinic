"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Cargando, ErrorCarga } from "@/components/shared/estados"
import { useDatos } from "@/lib/usar-datos"
import { useSesion } from "./contexto"

interface Props<T> {
  permiso: string
  cargar: (puede: (codigo: string) => boolean) => Promise<T>
  /** Cambia cuando cambian los filtros: vuelve a cargar. */
  clave?: string
  children: (datos: T) => React.ReactNode
}

/** Pantalla de un módulo: exige el permiso, carga sus datos y muestra la espera o el error. */
export function Modulo<T>(props: Props<T>) {
  const { puede } = useSesion()
  const router = useRouter()
  const permitido = puede(props.permiso)
  useEffect(() => { if (!permitido) router.replace("/dashboard?sin-permiso=1") }, [permitido, router])
  return permitido ? <Contenido {...props} /> : <Cargando />
}

function Contenido<T>({ cargar, clave, children }: Props<T>) {
  const { puede } = useSesion()
  const { datos, error, reintentar } = useDatos(() => cargar(puede), clave)
  if (error) return <ErrorCarga reintentar={reintentar} />
  return datos === undefined ? <Cargando /> : children(datos)
}
