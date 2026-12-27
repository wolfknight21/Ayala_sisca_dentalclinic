"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { obtenerPermisos, obtenerRoles, obtenerRolesConPermisos, obtenerUsuarios } from "@/lib/datos"
import { UsuariosCliente } from "./cliente"

export default function Page() {
  return (
    // La matriz de funciones exige poder ver los roles. Sin ese permiso solo se listan para asignarlos.
    <Modulo permiso="P001" cargar={(puede) => Promise.all([
      obtenerUsuarios(),
      puede("P002") ? obtenerRolesConPermisos() : obtenerRoles().then((r) => r.map((x) => ({ ...x, permisos: [] }))),
      puede("P002") ? obtenerPermisos() : [],
    ])}>
      {([usuarios, roles, permisos]) => <UsuariosCliente usuarios={usuarios} roles={roles} permisos={permisos} />}
    </Modulo>
  )
}
