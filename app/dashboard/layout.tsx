import { CierreInactividad } from "@/components/dashboard/cierre-inactividad"
import { ProveedorSesion } from "@/components/dashboard/contexto"
import { DashboardNav } from "@/components/dashboard/dashboard-nav"
import { TarjetaAcceso } from "@/components/shared/tarjeta-acceso"
import { Button } from "@/components/ui/button"
import { cerrarSesion } from "@/lib/actions/acceso"
import { obtenerNegocio, obtenerSesion } from "@/lib/sesion"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sesion, negocio] = await Promise.all([obtenerSesion(), obtenerNegocio()])

  if (!sesion || sesion.bloqueado) {
    return (
      <TarjetaAcceso
        titulo={sesion ? "Usuario bloqueado" : "No pudimos cargar tu cuenta"}
        descripcion={sesion ? "Comunícate con el administrador de la clínica." : "Cierra sesión e intenta entrar de nuevo."}>
        <form action={async () => { "use server"; await cerrarSesion() }}>
          <Button className="w-full">Cerrar sesión</Button>
        </form>
      </TarjetaAcceso>
    )
  }

  return (
    <ProveedorSesion sesion={sesion} negocio={negocio}>
      <CierreInactividad />
      <DashboardNav />
      {children}
    </ProveedorSesion>
  )
}
