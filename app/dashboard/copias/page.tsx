"use client"

import { Modulo } from "@/components/dashboard/modulo"
import { CopiasCliente } from "./cliente"

export default function Page() {
  return <Modulo permiso="P016" cargar={async () => null}>{() => <CopiasCliente />}</Modulo>
}
