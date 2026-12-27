"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerExpedientesResumen, obtenerTratamientos } from "@/lib/datos"
import { hoyClinica } from "@/lib/fechas"
import { TratamientosCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P009" cargar={() => Promise.all([obtenerTratamientos(), obtenerExpedientesResumen()])}>
      {([tratamientos, expedientes]) => <TratamientosCliente tratamientos={tratamientos} expedientes={expedientes} hoy={hoyClinica()} />}
    </Modulo>
  )
}
