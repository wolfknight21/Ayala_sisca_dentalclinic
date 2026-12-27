"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerCitas, obtenerDoctores, obtenerExpedientes, obtenerTratamientos } from "@/lib/datos"
import { ExpedientesCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P007" cargar={(puede) => Promise.all([
      obtenerExpedientes(), obtenerCitas(), obtenerDoctores(), puede("P009") ? obtenerTratamientos() : null,
    ])}>
      {([expedientes, citas, doctores, tratamientos]) => <ExpedientesCliente expedientes={expedientes} citas={citas} doctores={doctores} tratamientos={tratamientos} />}
    </Modulo>
  )
}
