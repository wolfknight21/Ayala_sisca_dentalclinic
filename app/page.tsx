"use client"

import { useEffect, useLayoutEffect, useState } from "react"
import { useRouter } from "next/navigation"
import LoginForm from "@/components/login-form"
import { usePestana } from "@/components/shared/pestana"
import { MOTIVO } from "@/lib/actions/acceso"
import { NEGOCIO_BASE, negocioGuardado, obtenerNegocio } from "@/lib/datos"
import type { Negocio } from "@/lib/types"
import { supabase } from "@/lib/supabase"

export default function LoginPage() {
  const router = useRouter()
  const [negocio, setNegocio] = useState<Negocio | null>(null)
  const [porInactividad, setPorInactividad] = useState(false)
  usePestana(negocio)

  // Antes de pintar la pantalla, para que no aparezca otro logotipo mientras responde el servidor.
  useLayoutEffect(() => setNegocio(negocioGuardado()), [])

  useEffect(() => {
    setPorInactividad(sessionStorage.getItem(MOTIVO) === "inactividad")
    void supabase.auth.getSession().then(({ data }) => { if (data.session) router.replace("/dashboard") })
    // Sin conexión se muestran los datos guardados o el nombre base: no impide entrar.
    obtenerNegocio().then(setNegocio, (e) => {
      console.error(e)
      setNegocio((n) => n ?? NEGOCIO_BASE)
    })
  }, [router])

  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4">
      <LoginForm negocio={negocio} porInactividad={porInactividad} anio={new Date().getFullYear()} />
    </div>
  )
}
