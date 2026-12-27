"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerPermisos, obtenerRolesConPermisos } from "@/lib/datos"
import { RolesCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P002" cargar={() => Promise.all([obtenerRolesConPermisos(), obtenerPermisos()])}>
      {([roles, permisos]) => <RolesCliente roles={roles} permisos={permisos} />}
    </Modulo>
  )
}
