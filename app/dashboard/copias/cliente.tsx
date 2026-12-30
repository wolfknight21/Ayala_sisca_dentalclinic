"use client"

import { useEffect, useState } from "react"
import { Download, FileSpreadsheet, Images, Loader2, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { Pagina } from "@/components/shared/pagina"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { obtenerRespaldo, restaurarRespaldo } from "@/lib/actions/respaldo"
import { descargarExcel } from "@/lib/excel"
import { zipImagenes } from "@/lib/imagenes"
import { formatoFechaHora } from "@/lib/fechas"
import { esquemaRespaldo, type Respaldo } from "@/lib/respaldo"
import { descargar } from "@/lib/utils"

const CLAVE = "sisca_ultima_copia"
type Tarea = "json" | "excel" | "imagenes" | "restaurar"

const nombreArchivo = (creado: string) =>
  `copia-de-seguridad-${new Date(creado).toLocaleString("sv-SE", { timeZone: "America/Guatemala" }).replace(" ", "-").replaceAll(":", "")}`

export function CopiasCliente() {
  const [ultima, setUltima] = useState<string | null>(null)
  const [tarea, setTarea] = useState<Tarea | null>(null)
  const [elegida, setElegida] = useState<Respaldo | null>(null)
  const [campo, setCampo] = useState(0)
  const [confirmar, setConfirmar] = useState(false)
  useEffect(() => setUltima(localStorage.getItem(CLAVE)), [])

  const ejecutar = async (cual: Tarea, accion: () => Promise<void>) => {
    setTarea(cual)
    try {
      await accion()
    } catch (e) {
      console.error(e)
      toast.error(e instanceof Error && e.message ? e.message : "No se pudo completar. Inténtalo de nuevo.")
    } finally {
      setTarea(null)
    }
  }

  const guardarCopia = async () => {
    const copia = await obtenerRespaldo()
    descargar(`${nombreArchivo(copia.creado)}.json`, new Blob([JSON.stringify(copia)], { type: "application/json" }))
    localStorage.setItem(CLAVE, copia.creado)
    setUltima(copia.creado)
  }

  const elegir = async (archivo?: File) => {
    setElegida(null)
    if (!archivo) return
    try {
      setElegida(esquemaRespaldo.parse(JSON.parse(await archivo.text())))
    } catch {
      setCampo((n) => n + 1)
      toast.error("El archivo no es una copia de seguridad de este sistema.")
    }
  }

  const restaurar = () => ejecutar("restaurar", async () => {
    // Siempre queda una copia de lo que se va a reemplazar.
    await guardarCopia()
    const r = await restaurarRespaldo(elegida!)
    if (!r.ok) throw new Error(r.error)
    toast.success(r.mensaje)
    setElegida(null)
    setCampo((n) => n + 1)
  })

  const t = elegida?.tablas
  const contenido = t && `${t.patients.length} pacientes, ${t.appointments.length} citas, ${t.clinical_records.length} expedientes y ${t.treatments.length} tratamientos`

  return (
    <Pagina titulo="Copias de Seguridad" descripcion="Descarga o restaura todos los datos de la clínica">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card className="entrar border-border/50">
          <CardHeader><CardTitle className="text-lg">Descargar copia de seguridad</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Guarda todos los datos de la clínica en un archivo. Hazlo al menos una vez por semana y guárdalo fuera de esta
              computadora, por ejemplo en Google Drive o en una memoria USB.
            </p>
            <p className="text-sm">Última copia descargada en este equipo: <strong>{ultima ? formatoFechaHora(ultima) : "nunca"}</strong></p>
            <div className="flex flex-wrap gap-3">
              <Button disabled={!!tarea} onClick={() => ejecutar("json", guardarCopia)}>
                {tarea === "json" ? <Loader2 className="animate-spin" /> : <Download />} Descargar copia completa (.json)
              </Button>
              <Button variant="outline" disabled={!!tarea} onClick={() => ejecutar("excel", async () => {
                const copia = await obtenerRespaldo()
                await descargarExcel(`${nombreArchivo(copia.creado)}.xlsx`, copia)
              })}>
                {tarea === "excel" ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />} Descargar todo en Excel
              </Button>
              <Button variant="outline" disabled={!!tarea} onClick={() => ejecutar("imagenes", async () => {
                const copia = await obtenerRespaldo()
                if (!copia.tablas.clinical_images.length) return void toast.info("Todavía no hay imágenes guardadas.")
                const { zip, faltantes } = await zipImagenes(copia)
                descargar(`${nombreArchivo(copia.creado).replace("copia-de-seguridad", "imagenes")}.zip`, zip)
                if (faltantes) toast.warning(`No se pudieron descargar ${faltantes} imágenes. Inténtalo de nuevo.`)
              })}>
                {tarea === "imagenes" ? <Loader2 className="animate-spin" /> : <Images />} Descargar imágenes (.zip)
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">El Excel sirve para consultar los datos. Para restaurar se necesita el archivo .json.
              Las fotos y radiografías no van dentro del .json: descárgalas aparte con el botón de imágenes.</p>
          </CardContent>
        </Card>

        <Card className="entrar entrar-2 border-border/50">
          <CardHeader><CardTitle className="text-lg">Restaurar desde una copia</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Reemplaza <strong>todos</strong> los datos actuales por los del archivo: pacientes, citas, expedientes, odontogramas,
              evolución, tratamientos y configuración del negocio. Las imágenes vuelven a su ficha si no se han eliminado del sistema. Se conservan los usuarios, los roles y la auditoría.
            </p>
            <Input key={campo} type="file" accept=".json,application/json" aria-label="Archivo de la copia" disabled={!!tarea}
              onChange={(e) => void elegir(e.target.files?.[0])} />
            {elegida && <p className="text-sm">Copia del <strong>{formatoFechaHora(elegida.creado)}</strong>: {contenido}.</p>}
            <Button variant="outline" className="text-destructive" disabled={!elegida || !!tarea} onClick={() => setConfirmar(true)}>
              {tarea === "restaurar" ? <Loader2 className="animate-spin" /> : <RotateCcw />} Restaurar
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="entrar entrar-3 border-border/50">
        <CardHeader><CardTitle className="text-lg">Protección de la información</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-2 text-sm">
            <li>Supabase guarda la base de datos cifrada (AES-256) y las conexiones viajan cifradas por HTTPS.</li>
            <li>Cada tabla tiene reglas de acceso por rol: sin una cuenta activa nadie puede leer los datos de los pacientes.</li>
            <li>El plan gratuito de Supabase no incluye copias automáticas. Por eso conviene la copia manual de esta pantalla.</li>
            <li>El archivo descargado contiene datos médicos sin cifrar. Guárdalo donde solo entre personal autorizado.</li>
          </ul>
        </CardContent>
      </Card>

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Reemplazar todos los datos?</AlertDialogTitle>
            <AlertDialogDescription>
              Los datos actuales se cambiarán por los de la copia: {contenido}. Antes se descargará una copia de lo que hay ahora.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void restaurar()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Restaurar copia
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Pagina>
  )
}
