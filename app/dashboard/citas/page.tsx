"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerCitas, obtenerDoctores, obtenerPacientes } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { CitasCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P006" cargar={(puede) => Promise.all([obtenerCitas(), obtenerDoctores(), puede("P004") ? obtenerPacientes() : []])}>
      {([citas, doctores, pacientes]) => <CitasCliente citas={citas} doctores={doctores} pacientes={pacientes} hoy={hoyClinica()} />}
    </Modulo>
  )
}
