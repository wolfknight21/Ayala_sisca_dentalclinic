import { z } from "zod"
import { aJpeg } from "@/lib/imagenes"
import { ESPACIO_IMAGENES, supabase } from "@/lib/supabase"
import { ESTADOS_CITA, OCLUSIONES, TIPOS_CONSULTA, TIPOS_IMAGEN, type Resultado } from "@/lib/types"
import { refrescar } from "@/lib/usar-datos"
import { explicar, fallo, resultadoFilas, validar } from "./comun"

const fecha = (m: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, m)
const hora = (m: string) => z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, m)
const texto = (max = 200) => z.string().trim().max(max, "Un campo es demasiado largo.")
const opcional = (max?: number) => texto(max).transform((v) => v || null)

const esquemaCita = z.object({
  id: z.uuid().nullable(),
  fecha_cita: fecha("Indica la fecha de la cita."),
  hora_inicio: hora("Indica la hora de inicio."),
  hora_fin: z.union([hora("Hora de fin no válida."), z.literal("")]).transform((v) => v || null),
  paciente_nombre: texto().min(1, "Indica el nombre del paciente."),
  telefono: opcional(30),
  tipo_consulta: z.enum(TIPOS_CONSULTA, "Selecciona el tipo de consulta."),
  /** Ausente = no cambiar el doctor que ya tenía. */
  doctor_id: z.uuid().nullable().optional(),
  estado: z.enum(ESTADOS_CITA),
})

export async function guardarCita(entrada: z.input<typeof esquemaCita>): Promise<Resultado> {
  const v = validar(esquemaCita, entrada)
  if ("error" in v) return fallo(v.error)
  const { id, doctor_id, ...cita } = v.datos

  let doctor: { doctor_id?: string | null; doctor_nombre?: string | null } = {}
  if (doctor_id === null) doctor = { doctor_id: null, doctor_nombre: null }
  else if (doctor_id) {
    const { data } = await supabase.rpc("listar_doctores")
    const d = (data as { id: string; nombre: string }[] | null)?.find((x) => x.id === doctor_id)
    if (!d) return fallo("Ese doctor ya no está disponible.")
    doctor = { doctor_id: d.id, doctor_nombre: d.nombre }
  }

  const fila = { ...cita, ...doctor }
  const r = id
    ? await supabase.from("appointments").update(fila).eq("id", id).select("no_cita")
    : await supabase.from("appointments").insert(fila).select("no_cita")
  return resultadoFilas(r, `Cita ${r.data?.[0]?.no_cita} guardada.`)
}

export async function eliminarCita(id: string): Promise<Resultado> {
  return resultadoFilas(await supabase.from("appointments").delete().eq("id", id).select("id"), "Cita eliminada.")
}

const esquemaExpediente = z.object({
  id: z.uuid().nullable(),
  no_cita: texto(20),
  paciente: texto().min(1, "Indica el nombre del paciente."),
  edad: z.number().int().min(0, "Edad no válida.").max(130, "Edad no válida.").nullable(),
  sexo: z.enum(["Masculino", "Femenino"]),
  telefono: texto(30),
  nombre_medico: texto(),
  motivo_consulta: texto(2000),
  historia_medica: z.record(z.string(), z.boolean()),
  historia_odontologica: z.record(z.string(), z.boolean()),
  dolor_dentario: texto(500),
  otras: texto(2000),
  evaluacion_oclusion: z.enum(OCLUSIONES.map((o) => o.value)),
  observaciones: texto(5000),
  odontograma: z
    .array(z.object({ id: z.number().int(), condition: z.enum(["caries", "extraccion", "tratamiento", "corona", "puente"]) }))
    .max(32),
})

export async function guardarExpediente(entrada: z.input<typeof esquemaExpediente>): Promise<Resultado> {
  const v = validar(esquemaExpediente, entrada)
  if ("error" in v) return fallo(v.error)
  const { data, error } = await supabase.rpc("guardar_expediente", { datos: v.datos })
  if (error) return fallo(explicar(error))
  refrescar()
  return { ok: true, mensaje: `Expediente ${data} guardado.`, codigo: data }
}

export async function eliminarExpediente(id: string): Promise<Resultado> {
  const { data } = await supabase.from("clinical_images").select("ruta").eq("record_id", id)
  const r = resultadoFilas(await supabase.from("clinical_records").delete().eq("id", id).select("id"), "Expediente eliminado.")
  if (r.ok && data?.length) await borrarArchivos(data.map((i) => i.ruta as string))
  return r
}

const archivos = () => supabase.storage.from(ESPACIO_IMAGENES)

/** El registro ya no existe: si el archivo queda huérfano solo ocupa espacio, nadie lo ve en la ficha. */
async function borrarArchivos(rutas: string[]) {
  const { error } = await archivos().remove(rutas)
  if (error) console.error("Borrar imágenes:", error.message)
}

const esquemaImagen = z.object({
  record_id: z.uuid(),
  fecha: fecha("Indica la fecha de la imagen."),
  tipo: z.enum(TIPOS_IMAGEN, "Selecciona el tipo de imagen."),
  pieza: z.number().int().nullable(),
  nota: opcional(500),
})

export async function subirImagenes(elegidas: File[], entrada: z.input<typeof esquemaImagen>): Promise<Resultado> {
  const v = validar(esquemaImagen, entrada)
  if ("error" in v) return fallo(v.error)
  if (!elegidas.length) return fallo("Elige al menos una imagen.")
  let subidas = 0
  const terminar = (error: string) => {
    if (subidas) refrescar()
    return fallo(subidas ? `Se subieron ${subidas} de ${elegidas.length} imágenes. ${error}` : error)
  }
  for (const archivo of elegidas) {
    const imagen = await aJpeg(archivo)
    if (!imagen) return terminar(`No se pudo leer "${archivo.name}". Usa una imagen JPG, PNG o WebP.`)
    const ruta = `${v.datos.record_id}/${crypto.randomUUID()}.jpg`
    const subida = await archivos().upload(ruta, imagen, { contentType: "image/jpeg", cacheControl: "31536000" })
    if (subida.error) {
      console.error("Subir imagen:", subida.error.message)
      return terminar("No se pudo subir la imagen. Revisa tu internet y tus permisos.")
    }
    const { error } = await supabase.from("clinical_images").insert({ ...v.datos, ruta })
    if (error) {
      await borrarArchivos([ruta])
      return terminar(explicar(error))
    }
    subidas++
  }
  refrescar()
  return { ok: true, mensaje: subidas === 1 ? "Imagen guardada." : `${subidas} imágenes guardadas.` }
}

export async function eliminarImagen(id: string, ruta: string): Promise<Resultado> {
  const r = resultadoFilas(await supabase.from("clinical_images").delete().eq("id", id).select("id"), "Imagen eliminada.")
  if (r.ok) await borrarArchivos([ruta])
  return r
}

const esquemaTratamiento = z.object({
  id: z.uuid().nullable(),
  record_id: z.uuid("Selecciona el expediente."),
  fecha_tratamiento: fecha("Indica la fecha del tratamiento."),
  pieza: z.number().int().nullable(),
  tratamiento: texto(2000).min(1, "Describe el tratamiento."),
  valor: z.number("Indica el valor.").positive("El valor debe ser mayor que cero.").max(9_999_999_999, "El valor es demasiado alto."),
})

export async function guardarTratamiento(entrada: z.input<typeof esquemaTratamiento>): Promise<Resultado> {
  const v = validar(esquemaTratamiento, entrada)
  if ("error" in v) return fallo(v.error)
  const { id, ...fila } = v.datos
  const r = id
    ? await supabase.from("treatments").update(fila).eq("id", id).select("no_tratamiento")
    : await supabase.from("treatments").insert(fila).select("no_tratamiento")
  return resultadoFilas(r, `Tratamiento ${r.data?.[0]?.no_tratamiento} guardado.`)
}

export async function eliminarTratamiento(id: string): Promise<Resultado> {
  return resultadoFilas(await supabase.from("treatments").delete().eq("id", id).select("id"), "Tratamiento eliminado.")
}
