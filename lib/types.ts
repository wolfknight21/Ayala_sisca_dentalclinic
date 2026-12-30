export const TIPOS_CONSULTA = [
  "Limpieza", "Extracción", "Revisión", "Ortodoncia", "Blanqueamiento", "Endodoncia", "Implante", "Urgencia",
] as const

export const ESTADOS_CITA = ["Pendiente", "Confirmada", "En Progreso", "Completada", "Cancelada"] as const
export type EstadoCita = (typeof ESTADOS_CITA)[number]

export interface Sesion {
  id: string
  codigo: string
  nombre: string
  apellido: string
  email: string
  bloqueado: boolean
  roles: string[]
  permisos: string[]
}

export interface Negocio {
  nombre_comercial: string
  direccion: string | null
  telefono: string | null
  correo_soporte: string | null
  logo: string | null
}

export interface Cita {
  id: string
  no_cita: string
  fecha_cita: string
  hora_inicio: string
  hora_fin: string | null
  paciente_nombre: string
  telefono: string | null
  tipo_consulta: string
  doctor_id: string | null
  doctor_nombre: string | null
  estado: EstadoCita
}

export interface Doctor {
  id: string
  nombre: string
}

export interface Paciente {
  id: string
  nombre: string
  telefono: string | null
}

export type CondicionPieza = "normal" | "caries" | "extraccion" | "tratamiento" | "corona" | "puente"
export interface PiezaMarcada {
  id: number
  condition: CondicionPieza
}

export const OCLUSIONES = [
  { value: "normoclusion", label: "Normoclusión" },
  { value: "maloclusion1", label: "Maloclusión Clase 1" },
  { value: "maloclusion2", label: "Maloclusión Clase 2" },
  { value: "maloclusion3", label: "Maloclusión Clase 3" },
  { value: "noEvaluable", label: "Oclusión no Evaluable" },
] as const

export const HISTORIA_MEDICA = [
  { key: "enfermedadCardiovascular", label: "Enfermedad Cardiovascular" },
  { key: "diabetes", label: "Diabetes" },
  { key: "problemasEndocrinos", label: "Problemas Endocrinos" },
  { key: "problemasRenales", label: "Problemas Renales" },
  { key: "alergias", label: "Alergias" },
  { key: "hepatitis", label: "Hepatitis" },
  { key: "embarazo", label: "Embarazo" },
  { key: "convulsionesDesmayos", label: "Convulsiones o Desmayos" },
  { key: "enfermedadesVenereas", label: "Enfermedades Venéreas" },
  { key: "fiebreReumatica", label: "Fiebre Reumática" },
  { key: "tuberculosis", label: "Tuberculosis" },
  { key: "hemorragia", label: "Hemorragia" },
  { key: "desordenesSanguineos", label: "Desórdenes Sanguíneos" },
  { key: "accidentes", label: "Accidentes" },
  { key: "otrasEnfermedades", label: "Otras Enfermedades" },
] as const

export const HISTORIA_ODONTOLOGICA = [
  { key: "hemorragia", label: "Hemorragia" },
  { key: "infecciones", label: "Infecciones" },
  { key: "alergias", label: "Alergias" },
  { key: "reaccionAnestesia", label: "Reacción a la Anestesia" },
] as const

export interface Expediente {
  id: string
  patient_id: string
  no_ficha: string
  no_cita: string | null
  nombre_medico: string | null
  motivo_consulta: string | null
  historia_medica: Record<string, boolean>
  historia_odontologica: Record<string, boolean>
  dolor_dentario: string | null
  otras: string | null
  evaluacion_oclusion: string
  observaciones: string | null
  created_at: string
  paciente: { nombre: string; edad: number | null; sexo: string | null; telefono: string | null }
  odontograma: PiezaMarcada[]
}

/** Lo mínimo de un expediente para asociarle tratamientos. */
export const TIPOS_IMAGEN = ["Radiografía", "Fotografía", "Odontograma", "Otra"] as const

/** Odontograma de una ficha al final de un día en que cambió. */
export interface EstadoOdontograma {
  id: string
  fecha: string
  no_ficha: string
  piezas: PiezaMarcada[]
}

export interface ImagenClinica {
  id: string
  fecha: string
  tipo: (typeof TIPOS_IMAGEN)[number]
  pieza: number | null
  nota: string | null
  ruta: string
  no_ficha: string
  /** Enlace temporal; null si el archivo no se pudo leer. */
  url: string | null
}

export interface ExpedienteResumen {
  id: string
  no_ficha: string
  nombre_medico: string | null
  motivo_consulta: string | null
  paciente: { nombre: string; telefono: string | null }
}

export interface Tratamiento {
  id: string
  no_tratamiento: string
  record_id: string
  fecha_tratamiento: string
  pieza: number | null
  tratamiento: string
  valor: number
}

export interface TratamientoReporte extends Omit<Tratamiento, "record_id"> {
  expediente: { no_ficha: string; nombre_medico: string | null; paciente: { nombre: string } }
}

export interface Permiso {
  id: string
  codigo: string
  nombre: string
  descripcion: string
  activo: boolean
  sistema: boolean
}

export interface Rol {
  id: string
  codigo: string
  nombre: string
  descripcion: string
  sistema: boolean
}

export interface RolConPermisos extends Rol {
  permisos: string[]
}

export interface Usuario {
  id: string
  codigo: string
  nombre: string
  apellido: string
  telefono: string | null
  email: string
  direccion: string | null
  usuario: string | null
  bloqueado: boolean
  roles: string[]
}

export interface EventoAuditoria {
  id: number
  created_at: string
  tabla: string
  registro_id: string
  registro_codigo: string | null
  accion: string
  usuario_email: string | null
  datos_anteriores: Record<string, unknown> | null
  datos_nuevos: Record<string, unknown> | null
}

export type Resultado = { ok: true; mensaje?: string; codigo?: string } | { ok: false; error: string }
