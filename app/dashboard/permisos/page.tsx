import { PermisosCliente } from "./cliente"
import { obtenerPermisos } from "@/lib/datos"
import { exigirPermiso } from "@/lib/sesion"

export default async function PermisosPage() {
  await exigirPermiso("P003")
  return <PermisosCliente permisos={await obtenerPermisos()} />
}
