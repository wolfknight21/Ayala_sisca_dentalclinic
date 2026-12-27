import { CitasCliente } from "./cliente"
import { obtenerCitas, obtenerDoctores, obtenerPacientes } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { exigirPermiso } from "@/lib/sesion"

export default async function CitasPage() {
  const sesion = await exigirPermiso("P006")
  const [citas, doctores, pacientes] = await Promise.all([
    obtenerCitas(), obtenerDoctores(), sesion.permisos.includes("P004") ? obtenerPacientes() : [],
  ])
  return <CitasCliente citas={citas} doctores={doctores} pacientes={pacientes} hoy={hoyClinica()} />
}
