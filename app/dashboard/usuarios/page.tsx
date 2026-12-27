"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerRoles, obtenerUsuarios } from "@/lib/datos"
import { UsuariosCliente } from "./cliente"

export default function Page() {
  return (
    <Modulo permiso="P001" cargar={() => Promise.all([obtenerUsuarios(), obtenerRoles()])}>
      {([usuarios, roles]) => <UsuariosCliente usuarios={usuarios} roles={roles} />}
    </Modulo>
  )
}
