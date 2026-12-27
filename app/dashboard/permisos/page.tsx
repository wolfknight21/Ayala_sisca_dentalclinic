"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerPermisos } from "@/lib/datos"
import { PermisosCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P003" cargar={obtenerPermisos}>
      {(permisos) => <PermisosCliente permisos={permisos} />}
    </Modulo>
  )
}
