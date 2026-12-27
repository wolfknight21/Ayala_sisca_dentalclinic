import { RolesCliente } from "./cliente"
import { obtenerPermisos, obtenerRolesConPermisos } from "@/lib/datos"
import { exigirPermiso } from "@/lib/sesion"

export default async function RolesPage() {
  await exigirPermiso("P002")
  const [roles, permisos] = await Promise.all([obtenerRolesConPermisos(), obtenerPermisos()])
  return <RolesCliente roles={roles} permisos={permisos} />
}
