import type { Respaldo } from "@/lib/respaldo"
import { ESPACIO_IMAGENES, supabase } from "@/lib/supabase"

/** Lado mayor de la imagen guardada: suficiente para ampliar una radiografía sin llenar el espacio gratuito. */
const LADO = 2400

/** Reduce la imagen y quita sus datos ocultos, como la ubicación. Devuelve null si el navegador no la puede leer. */
export async function aJpeg(archivo: Blob): Promise<Blob | null> {
  let original: ImageBitmap
  try {
    original = await createImageBitmap(archivo)
  } catch {
    return null
  }
  const escala = Math.min(1, LADO / Math.max(original.width, original.height))
  const lienzo = document.createElement("canvas")
  lienzo.width = Math.max(1, Math.round(original.width * escala))
  lienzo.height = Math.max(1, Math.round(original.height * escala))
  const c = lienzo.getContext("2d")!
  c.fillStyle = "#fff"
  c.fillRect(0, 0, lienzo.width, lienzo.height)
  c.imageSmoothingQuality = "high"
  c.drawImage(original, 0, 0, lienzo.width, lienzo.height)
  original.close()
  return new Promise((listo) => lienzo.toBlob(listo, "image/jpeg", 0.9))
}

const limpio = (s: unknown) => String(s ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").trim()

/** Todas las imágenes de la copia, en una carpeta por ficha. */
export async function zipImagenes({ tablas: t }: Respaldo): Promise<{ zip: Blob; faltantes: number }> {
  const { zip } = await import("fflate")
  const pacientes = new Map(t.patients.map((p) => [p.id, p.nombre]))
  const fichas = new Map(t.clinical_records.map((f) => [f.id, f]))
  const contenido: Record<string, Uint8Array> = {}
  let faltantes = 0
  const pendientes = t.clinical_images.map((imagen, i) => ({ imagen, i }))
  // Pocas a la vez, para no saturar una conexión lenta.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let x = pendientes.shift(); x; x = pendientes.shift()) {
      const { imagen, i } = x
      const { data } = await supabase.storage.from(ESPACIO_IMAGENES).download(String(imagen.ruta))
      if (!data) { faltantes++; continue }
      const ficha = fichas.get(imagen.record_id)
      const nombre = [imagen.fecha, imagen.tipo, imagen.pieza && `pieza ${imagen.pieza}`, i + 1].filter(Boolean).map(limpio).join(" - ")
      contenido[`${limpio(ficha?.no_ficha)} ${limpio(pacientes.get(ficha?.patient_id))}/${nombre}.jpg`] = new Uint8Array(await data.arrayBuffer())
    }
  }))
  return new Promise((listo, error) =>
    zip(contenido, { level: 0 }, (e, datos) => (e ? error(e) : listo({ zip: new Blob([datos as BlobPart], { type: "application/zip" }), faltantes }))))
}
