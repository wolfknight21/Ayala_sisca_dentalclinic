import { ConfiguracionCliente } from "./cliente"
import { exigirPermiso, obtenerNegocio } from "@/lib/sesion"

export default async function ConfiguracionPage() {
  await exigirPermiso("P015")
  return <ConfiguracionCliente negocio={await obtenerNegocio()} />
}
