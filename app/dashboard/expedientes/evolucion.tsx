"use client"

import { useState } from "react"
import { ArrowRight, Columns2, ImageOff, ImagePlus, Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useSesion } from "@/components/dashboard/contexto"
import { ConfirmarEliminacion } from "@/components/shared/confirmar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { eliminarImagen, subirImagenes } from "@/lib/actions/clinica"
import { obtenerEvolucion } from "@/lib/datos"
import { formatoFecha, hoyClinica } from "@/lib/fechas"
import { TIPOS_IMAGEN, type EstadoOdontograma, type Expediente, type ImagenClinica, type PiezaMarcada } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"
import { useDatos } from "@/lib/usar-datos"
import { cn } from "@/lib/utils"
import { nombreCondicion, Odontogram } from "./odontograma"

const PIEZAS = [1, 2, 3, 4].flatMap((c) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => c * 10 + n))

function cambios(antes: PiezaMarcada[], despues: PiezaMarcada[]) {
  const estado = (l: PiezaMarcada[], id: number) => l.find((p) => p.id === id)?.condition ?? "normal"
  return PIEZAS.map((id) => ({ id, de: estado(antes, id), a: estado(despues, id) })).filter((c) => c.de !== c.a)
}

/** Lo que cambió en la boca del paciente entre visitas, con sus fotos y radiografías. */
export function Evolucion({ ficha }: { ficha: Expediente }) {
  const { datos, error, reintentar } = useDatos(() => obtenerEvolucion(ficha.patient_id), ficha.patient_id)
  if (!datos) {
    return (
      <Card className="mb-6 border-border/50">
        <CardContent className="flex items-center gap-3 text-sm text-muted-foreground">
          {error
            ? <>No se pudo cargar la evolución. <Button variant="outline" size="sm" onClick={reintentar}>Reintentar</Button></>
            : <><Loader2 className="h-4 w-4 animate-spin" /> Cargando evolución…</>}
        </CardContent>
      </Card>
    )
  }
  return (
    <div className="mb-6 space-y-4">
      <LineaDeTiempo estados={datos.estados} />
      <Imagenes ficha={ficha} imagenes={datos.imagenes} />
    </div>
  )
}

function LineaDeTiempo({ estados }: { estados: EstadoOdontograma[] }) {
  const [elegido, setElegido] = useState<string | null>(null)
  const [contra, setContra] = useState<string | null>(null)
  const varias = new Set(estados.map((e) => e.no_ficha)).size > 1
  const nombre = (e: EstadoOdontograma) => formatoFecha(e.fecha) + (varias ? ` · ${e.no_ficha}` : "")

  const i = Math.max(elegido ? estados.findIndex((e) => e.id === elegido) : estados.length - 1, 0)
  const despues = estados[i]
  const anteriores = estados.slice(0, i)
  // Sin elegir nada se compara la primera visita con la más reciente.
  const antes = anteriores.find((e) => e.id === contra) ?? anteriores[0]
  const lista = antes ? cambios(antes.piezas, despues.piezas) : []

  return (
    <Card className="entrar gap-3 border-border/50 py-4">
      <CardHeader className="px-4 sm:px-5">
        <CardTitle className="text-base text-primary">Evolución del odontograma</CardTitle>
        <p className="text-sm text-muted-foreground">
          {!estados.length ? "Marca piezas en el odontograma y guarda la ficha: aquí quedará el estado de cada visita."
            : estados.length === 1 ? "Este es el primer registro. Cuando el odontograma cambie otro día, aquí verás el antes y el después."
            : "Elige una fecha para ver qué cambió desde una visita anterior."}
        </p>
      </CardHeader>
      {despues && (
        <CardContent className="grid gap-4 px-4 sm:px-5 2xl:grid-cols-[15rem_minmax(0,1fr)]">
          <ol aria-label="Visitas" className="flex gap-2 overflow-x-auto pb-1 2xl:max-h-[30rem] 2xl:flex-col 2xl:overflow-y-auto">
            {estados.map((e, n) => {
              const total = n ? cambios(estados[n - 1].piezas, e.piezas).length : e.piezas.length
              return (
                <li key={e.id} className="shrink-0">
                  <button type="button" aria-pressed={e.id === despues.id} onClick={() => { setElegido(e.id); setContra(null) }}
                    className={cn("w-full rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      e.id === despues.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50")}>
                    <span className="block text-sm font-medium">{nombre(e)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {n ? `${total} ${total === 1 ? "cambio" : "cambios"}` : `Primer registro, ${total} ${total === 1 ? "pieza" : "piezas"}`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>

          <div className="min-w-0 space-y-3">
            <div className={cn("grid gap-4", antes && "xl:grid-cols-2")}>
              {antes && (
                <section className="min-w-0 rounded-lg bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">Antes</h3>
                    <Select value={antes.id} onValueChange={setContra}>
                      <SelectTrigger size="sm" aria-label="Comparar con"><SelectValue /></SelectTrigger>
                      <SelectContent>{anteriores.map((e) => <SelectItem key={e.id} value={e.id}>{nombre(e)}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <Odontogram teeth={antes.piezas} disabled etiqueta="Antes" resaltar={lista.map((c) => c.id)} />
                </section>
              )}
              <section className="min-w-0 rounded-lg bg-muted/30 p-3">
                <h3 className="flex min-h-8 items-center gap-2 text-sm font-semibold">{antes ? "Después" : "Registro"} <span className="font-normal">{nombre(despues)}</span></h3>
                <Odontogram teeth={despues.piezas} disabled etiqueta={antes ? "Después" : "Registro"} resaltar={lista.map((c) => c.id)} />
              </section>
            </div>
            {antes && (
              <ul aria-label="Cambios" className="flex flex-wrap gap-2 text-sm">
                {lista.length ? lista.map((c) => (
                  <li key={c.id} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
                    <strong>{c.id}</strong> {nombreCondicion(c.de)} <ArrowRight className="h-3.5 w-3.5 text-primary" aria-label="a" /> {nombreCondicion(c.a)}
                  </li>
                )) : <li className="text-muted-foreground">Sin diferencias entre estas dos fechas.</li>}
              </ul>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}

const describir = (i: ImagenClinica) => `${i.tipo}${i.pieza ? `, pieza ${i.pieza}` : ""}, ${formatoFecha(i.fecha)}`

function Imagen({ imagen, className }: { imagen: ImagenClinica; className?: string }) {
  return imagen.url
    // eslint-disable-next-line @next/next/no-img-element -- sitio estático, enlace temporal
    ? <img src={imagen.url} alt={describir(imagen)} loading="lazy" className={className} />
    : <span className={cn("flex items-center justify-center text-muted-foreground", className)}><ImageOff aria-label="Imagen no disponible" /></span>
}

function Imagenes({ ficha, imagenes }: { ficha: Expediente; imagenes: ImagenClinica[] }) {
  const { puede } = useSesion()
  const { pendiente, ejecutar } = useAccion()
  const [subir, setSubir] = useState(false)
  const [pieza, setPieza] = useState("todas")
  const [marcadas, setMarcadas] = useState<string[]>([])
  const [abiertas, setAbiertas] = useState<string[]>([])
  const [borrar, setBorrar] = useState<ImagenClinica | null>(null)

  const conPieza = [...new Set(imagenes.flatMap((i) => i.pieza ?? []))].sort((a, b) => a - b)
  const filtro = conPieza.includes(Number(pieza)) ? pieza : "todas"
  const visibles = filtro === "todas" ? imagenes : imagenes.filter((i) => String(i.pieza) === filtro)
  // Al comparar, la más antigua va primero.
  const ver = imagenes.filter((i) => abiertas.includes(i.id)).reverse()
  const elegidas = marcadas.filter((id) => imagenes.some((i) => i.id === id))

  return (
    <Card className="entrar gap-3 border-border/50 py-4">
      <CardHeader className="flex flex-col gap-3 px-4 sm:px-5 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1.5">
          <CardTitle className="text-base text-primary">Fotos y radiografías</CardTitle>
          <p className="text-sm text-muted-foreground">
            {imagenes.length > 1 ? "Marca dos imágenes para compararlas lado a lado." : "Guarda aquí las imágenes que sacas con tu aplicación o con la cámara."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {conPieza.length > 0 && (
            <Select value={filtro} onValueChange={setPieza}>
              <SelectTrigger aria-label="Filtrar por pieza"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las piezas</SelectItem>
                {conPieza.map((p) => <SelectItem key={p} value={String(p)}>Pieza {p}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {imagenes.length > 1 && (
            <Button type="button" variant="outline" disabled={elegidas.length !== 2} onClick={() => setAbiertas(elegidas)}>
              <Columns2 /> Comparar ({elegidas.length} de 2)
            </Button>
          )}
          {puede("P008") && <Button type="button" onClick={() => setSubir(true)}><ImagePlus /> Subir imagen</Button>}
        </div>
      </CardHeader>
      <CardContent className="px-4 sm:px-5">
        {visibles.length ? (
          <ul aria-label="Imágenes del paciente" className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
            {visibles.map((i) => (
              <li key={i.id} className={cn("relative overflow-hidden rounded-lg border", elegidas.includes(i.id) ? "border-primary ring-2 ring-primary" : "border-border")}>
                <button type="button" onClick={() => setAbiertas([i.id])} aria-label={`Ver ${describir(i)}`} className="block w-full text-left focus-visible:outline-2 focus-visible:outline-ring">
                  <Imagen imagen={i} className="aspect-4/3 w-full bg-black object-contain" />
                  <span className="block space-y-1 p-2.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">{i.tipo}</Badge>
                      {i.pieza && <Badge variant="outline">Pieza {i.pieza}</Badge>}
                    </span>
                    <span className="block text-xs text-muted-foreground">{formatoFecha(i.fecha)}</span>
                    {i.nota && <span className="line-clamp-2 text-xs">{i.nota}</span>}
                  </span>
                </button>
                {imagenes.length > 1 && (
                  <label className="absolute left-0 top-0 flex cursor-pointer p-2">
                    <Checkbox aria-label={`Comparar ${describir(i)}`} className="size-5 bg-background" checked={elegidas.includes(i.id)}
                      onCheckedChange={(v) => setMarcadas(v === true ? [...elegidas, i.id].slice(-2) : elegidas.filter((x) => x !== i.id))} />
                  </label>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">Todavía no hay imágenes de este paciente.</p>}
      </CardContent>

      {subir && <SubirImagenes ficha={ficha} onCerrar={() => setSubir(false)} />}

      <Dialog open={ver.length > 0} onOpenChange={(v) => !v && setAbiertas([])}>
        <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-[min(95vw,90rem)]">
          <DialogHeader>
            <DialogTitle>{ver.length === 2 ? "Antes y después" : ver[0]?.tipo}</DialogTitle>
            <DialogDescription>{ficha.paciente.nombre}</DialogDescription>
          </DialogHeader>
          <div className={cn("grid gap-4", ver.length === 2 && "md:grid-cols-2")}>
            {ver.map((i) => (
              <figure key={i.id} className="min-w-0 space-y-2">
                <Imagen imagen={i} className={cn("w-full rounded-lg bg-black object-contain", ver.length === 2 ? "h-[36dvh] md:h-[65dvh]" : "h-[65dvh]")} />
                <figcaption className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words">
                    <strong>{describir(i)}</strong> · {i.no_ficha}
                    {i.nota && <span className="block text-muted-foreground">{i.nota}</span>}
                  </span>
                  {ver.length === 1 && puede("P008") && puede("P013") && (
                    <Button type="button" variant="outline" size="sm" className="text-destructive" disabled={pendiente} onClick={() => setBorrar(i)}><Trash2 /> Eliminar</Button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmarEliminacion abierto={!!borrar} que={`la imagen (${borrar ? describir(borrar) : ""})`} onCancelar={() => setBorrar(null)}
        onConfirmar={() => {
          const i = borrar!
          setBorrar(null)
          ejecutar(() => eliminarImagen(i.id, i.ruta), () => setAbiertas([]))
        }} />
    </Card>
  )
}

function SubirImagenes({ ficha, onCerrar }: { ficha: Expediente; onCerrar: () => void }) {
  const { pendiente, ejecutar } = useAccion()
  const [archivos, setArchivos] = useState<File[]>([])
  const [tipo, setTipo] = useState<(typeof TIPOS_IMAGEN)[number]>("Radiografía")
  const [fecha, setFecha] = useState(hoyClinica)
  const [pieza, setPieza] = useState("ninguna")
  const [nota, setNota] = useState("")

  const pegar = (e: React.ClipboardEvent) => {
    const pegados = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"))
    if (!pegados.length) return
    e.preventDefault()
    setArchivos((a) => [...a, ...pegados])
    toast.success("Imagen pegada.")
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !pendiente && onCerrar()}>
      <DialogContent className="max-h-[95dvh] overflow-y-auto" onPaste={pegar}>
        <DialogHeader>
          <DialogTitle>Subir imagen</DialogTitle>
          <DialogDescription>{ficha.no_ficha} · {ficha.paciente.nombre}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault()
          ejecutar(() => subirImagenes(archivos, { record_id: ficha.id, tipo, fecha, pieza: pieza === "ninguna" ? null : Number(pieza), nota }), onCerrar)
        }}>
          <div className="space-y-1.5">
            <Label htmlFor="imagen-archivo">Archivos</Label>
            <Input id="imagen-archivo" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={pendiente}
              onChange={(e) => setArchivos([...(e.target.files ?? [])])} />
            <p className="text-xs text-muted-foreground">
              Expórtala desde tu aplicación como JPG o PNG y elígela aquí. También puedes copiarla y pegarla con Ctrl + V, o tomar la foto desde el teléfono.
            </p>
            {archivos.length > 0 && <p className="text-sm break-words">{archivos.length === 1 ? "1 imagen lista" : `${archivos.length} imágenes listas`}: {archivos.map((a) => a.name).join(", ")}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 min-w-0">
              <Label htmlFor="imagen-tipo">Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
                <SelectTrigger id="imagen-tipo" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS_IMAGEN.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 min-w-0">
              <Label htmlFor="imagen-fecha">Fecha</Label>
              <Input id="imagen-fecha" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <Label htmlFor="imagen-pieza">Pieza</Label>
              <Select value={pieza} onValueChange={setPieza}>
                <SelectTrigger id="imagen-pieza" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ninguna">General</SelectItem>
                  {PIEZAS.map((p) => <SelectItem key={p} value={String(p)}>Pieza {p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="imagen-nota">Nota</Label>
            <Textarea id="imagen-nota" maxLength={500} value={nota} placeholder="Opcional" onChange={(e) => setNota(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={pendiente} onClick={onCerrar}>Cancelar</Button>
            <Button disabled={pendiente || !archivos.length}>{pendiente ? <Loader2 className="animate-spin" /> : <ImagePlus />} {pendiente ? "Subiendo…" : "Subir"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
