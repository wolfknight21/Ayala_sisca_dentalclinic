"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import LoginForm from "@/components/login-form"
import { useIconoPestana } from "@/components/shared/icono-pestana"
import { MOTIVO } from "@/lib/actions/acceso"
import { NEGOCIO_BASE, obtenerNegocio } from "@/lib/datos"
import { supabase } from "@/lib/supabase"

export default function LoginPage() {
  const router = useRouter()
  const [negocio, setNegocio] = useState(NEGOCIO_BASE)
  const [porInactividad, setPorInactividad] = useState(false)
  useIconoPestana(negocio === NEGOCIO_BASE ? undefined : negocio.logo)

  useEffect(() => {
    setPorInactividad(sessionStorage.getItem(MOTIVO) === "inactividad")
    void supabase.auth.getSession().then(({ data }) => { if (data.session) router.replace("/dashboard") })
    // Sin conexión se muestra el nombre base: no impide entrar.
    obtenerNegocio().then(setNegocio, console.error)
  }, [router])

  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4">
      <LoginForm negocio={negocio} porInactividad={porInactividad} anio={new Date().getFullYear()} />
    </div>
  )
}
