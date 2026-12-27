"use client"

import { Suspense, useEffect, useState } from "react"
import { CierreInactividad } from "@/components/dashboard/cierre-inactividad"
import { ProveedorSesion } from "@/components/dashboard/contexto"
import { DashboardNav } from "@/components/dashboard/dashboard-nav"
import { Cargando, ErrorCarga } from "@/components/shared/estados"
import { useIconoPestana } from "@/components/shared/icono-pestana"
import { TarjetaAcceso } from "@/components/shared/tarjeta-acceso"
import { Button } from "@/components/ui/button"
import { cerrarSesion, irAlInicio, obtenerSesion } from "@/lib/actions/acceso"
import { obtenerNegocio } from "@/lib/datos"
import { supabase } from "@/lib/supabase"
import { useDatos } from "@/lib/usar-datos"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [dentro, setDentro] = useState(false)
  useEffect(() => {
    // La app no se muestra dentro de otra página, para que nadie la use como señuelo.
    if (window.self !== window.top) return
    // Avisa al abrir y también si la sesión termina o se cierra en otra pestaña.
    const { data } = supabase.auth.onAuthStateChange((_, sesion) => (sesion ? setDentro(true) : irAlInicio()))
    return () => data.subscription.unsubscribe()
  }, [])
  return dentro ? <Panel>{children}</Panel> : <Cargando />
}

function Panel({ children }: { children: React.ReactNode }) {
  const { datos, error, reintentar } = useDatos(() => Promise.all([obtenerSesion(), obtenerNegocio()]))
  useIconoPestana(datos?.[1].logo)
  if (error) return <ErrorCarga reintentar={reintentar} />
  if (!datos) return <Cargando />
  const [sesion, negocio] = datos

  if (!sesion || sesion.bloqueado) {
    return (
      <TarjetaAcceso
        titulo={sesion ? "Usuario bloqueado" : "No pudimos cargar tu cuenta"}
        descripcion={sesion ? "Comunícate con el administrador de la clínica." : "Cierra sesión e intenta entrar de nuevo."}>
        <Button className="w-full" onClick={() => void cerrarSesion()}>Cerrar sesión</Button>
      </TarjetaAcceso>
    )
  }

  return (
    <ProveedorSesion sesion={sesion} negocio={negocio}>
      <CierreInactividad />
      <DashboardNav />
      <Suspense fallback={<Cargando />}>{children}</Suspense>
    </ProveedorSesion>
  )
}
