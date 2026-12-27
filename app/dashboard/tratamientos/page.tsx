import { TratamientosCliente } from "./cliente"
import { obtenerExpedientesResumen, obtenerTratamientos } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { exigirPermiso } from "@/lib/sesion"

export default async function TratamientosPage() {
  await exigirPermiso("P009")
  const [tratamientos, expedientes] = await Promise.all([obtenerTratamientos(), obtenerExpedientesResumen()])
  return <TratamientosCliente tratamientos={tratamientos} expedientes={expedientes} hoy={hoyClinica()} />
}
