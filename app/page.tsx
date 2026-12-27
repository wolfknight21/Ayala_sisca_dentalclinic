import LoginForm from "@/components/login-form"
import { obtenerNegocio } from "@/lib/sesion"

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ motivo?: string }> }) {
  const [negocio, { motivo }] = await Promise.all([obtenerNegocio(), searchParams])
  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4">
      <LoginForm negocio={negocio} porInactividad={motivo === "inactividad"} anio={new Date().getFullYear()} />
    </div>
  )
}
