"use client"

import { createContext, useContext } from "react"
import type { Negocio, Sesion } from "@/lib/types"

const Contexto = createContext<{ sesion: Sesion; negocio: Negocio } | null>(null)

export function ProveedorSesion({ sesion, negocio, children }: { sesion: Sesion; negocio: Negocio; children: React.ReactNode }) {
  return <Contexto.Provider value={{ sesion, negocio }}>{children}</Contexto.Provider>
}

export function useSesion() {
  const valor = useContext(Contexto)
  if (!valor) throw new Error("useSesion se usa dentro del panel")
  return { ...valor, puede: (codigo: string) => valor.sesion.permisos.includes(codigo) }
}
