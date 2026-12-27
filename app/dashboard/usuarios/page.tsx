import { UsuariosCliente } from "./cliente"
import { obtenerRoles, obtenerUsuarios } from "@/lib/datos"
import { exigirPermiso } from "@/lib/sesion"

export default async function UsuariosPage() {
  await exigirPermiso("P001")
  const [usuarios, roles] = await Promise.all([obtenerUsuarios(), obtenerRoles()])
  return <UsuariosCliente usuarios={usuarios} roles={roles} />
}
