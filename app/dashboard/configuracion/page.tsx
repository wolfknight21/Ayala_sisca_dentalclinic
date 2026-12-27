"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerNegocio } from "@/lib/datos"
import { ConfiguracionCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P015" cargar={obtenerNegocio}>
      {(negocio) => <ConfiguracionCliente negocio={negocio} />}
    </Modulo>
  )
}
