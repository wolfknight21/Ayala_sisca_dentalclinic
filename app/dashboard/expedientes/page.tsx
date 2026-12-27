import { ExpedientesCliente } from "./cliente"
import { obtenerCitas, obtenerDoctores, obtenerExpedientes } from "@/lib/datos"
import { exigirPermiso } from "@/lib/sesion"

export default async function ExpedientesPage() {
  await exigirPermiso("P007")
  const [expedientes, citas, doctores] = await Promise.all([obtenerExpedientes(), obtenerCitas(), obtenerDoctores()])
  return <ExpedientesCliente expedientes={expedientes} citas={citas} doctores={doctores} />
}
