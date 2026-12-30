import { ESPACIO_IMAGENES, supabase } from "@/lib/supabase"
import type {
  Cita, Doctor, EstadoOdontograma, EventoAuditoria, Expediente, ExpedienteResumen, ImagenClinica, Negocio, Paciente, Permiso, PiezaMarcada, Rol,
  RolConPermisos, Tratamiento, TratamientoReporte, Usuario,
} from "@/lib/types"

type Pagina = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>

/** Supabase entrega como máximo 1000 filas por consulta: se piden todas las páginas. */
async function todas<T>(consulta: (desde: number, hasta: number) => Pagina): Promise<T[]> {
  const filas: T[] = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await consulta(desde, desde + 999)
    if (error) throw new Error(error.message)
    filas.push(...((data ?? []) as T[]))
    if (!data || data.length < 1000) return filas
  }
}

export const NEGOCIO_BASE: Negocio = {
  nombre_comercial: "Clínica Dental Ayala", direccion: null, telefono: null, correo_soporte: null, logo: null,
}

export async function obtenerNegocio(): Promise<Negocio> {
  const { data, error } = await supabase.from("business_settings")
    .select("nombre_comercial, direccion, telefono, correo_soporte, logo").maybeSingle()
  if (error) throw new Error(error.message)
  const negocio = data ?? NEGOCIO_BASE
  try {
    localStorage.setItem(NEGOCIO_GUARDADO, JSON.stringify(negocio))
  } catch {
    // Sin almacenamiento, el inicio de sesión espera la respuesta del servidor.
  }
  return negocio
}

const NEGOCIO_GUARDADO = "sisca-negocio"

/** Los datos públicos de la última visita, para mostrar el logotipo correcto sin esperar al servidor. */
export function negocioGuardado(): Negocio | null {
  try {
    const guardado = JSON.parse(localStorage.getItem(NEGOCIO_GUARDADO) ?? "null")
    return typeof guardado?.nombre_comercial === "string" ? guardado : null
  } catch {
    return null
  }
}

export async function obtenerEstadisticas(): Promise<{ usuarios: number; roles: number; permisos: number } | null> {
  const { data, error } = await supabase.rpc("estadisticas_sistema")
  if (error) throw new Error(error.message)
  return data
}

/** Fechas AAAA-MM-DD, ambas incluidas. */
export type Rango = { desde: string; hasta: string }

export async function obtenerCitas(rango?: Rango) {
  return todas<Cita>((a, b) => {
    let q = supabase.from("appointments")
      .select("id, no_cita, fecha_cita, hora_inicio, hora_fin, paciente_nombre, telefono, tipo_consulta, doctor_id, doctor_nombre, estado")
    if (rango) q = q.gte("fecha_cita", rango.desde).lte("fecha_cita", rango.hasta)
    return q.order("fecha_cita").order("hora_inicio").order("id").range(a, b)
  })
}

export async function obtenerDoctores(): Promise<Doctor[]> {
  const { data, error } = await supabase.rpc("listar_doctores")
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function obtenerPacientes() {
  return todas<Paciente>((a, b) => supabase.from("patients").select("id, nombre, telefono").order("nombre").order("id").range(a, b))
}

export async function obtenerExpedientes(): Promise<Expediente[]> {
  const filas = await todas<
    Omit<Expediente, "odontograma"> & { tooth_conditions: { pieza: number; condicion: PiezaMarcada["condition"] }[] }
  >((a, b) =>
    supabase.from("clinical_records")
      .select("id, patient_id, no_ficha, no_cita, nombre_medico, motivo_consulta, historia_medica, historia_odontologica, dolor_dentario, otras, evaluacion_oclusion, observaciones, created_at, paciente:patients(nombre, edad, sexo, telefono), tooth_conditions(pieza, condicion)")
      .order("created_at", { ascending: false }).order("id").range(a, b),
  )
  return filas.map(({ tooth_conditions, ...f }) => ({
    ...f,
    odontograma: tooth_conditions
      .map((t) => ({ id: t.pieza, condition: t.condicion }))
      .sort((x, y) => x.id - y.id),
  }))
}

/** Historial de todas las fichas del paciente, del más antiguo al más reciente, y sus imágenes, de la más nueva a la más antigua. */
export async function obtenerEvolucion(paciente: string): Promise<{ estados: EstadoOdontograma[]; imagenes: ImagenClinica[] }> {
  type Ficha = { ficha: { no_ficha: string } }
  const [estados, imagenes] = await Promise.all([
    todas<Omit<EstadoOdontograma, "no_ficha"> & Ficha>((a, b) =>
      supabase.from("odontogram_history").select("id, fecha, piezas, ficha:clinical_records!inner(no_ficha, patient_id)")
        .eq("ficha.patient_id", paciente).order("fecha").order("created_at").order("id").range(a, b)),
    todas<Omit<ImagenClinica, "no_ficha" | "url"> & Ficha>((a, b) =>
      supabase.from("clinical_images").select("id, fecha, tipo, pieza, nota, ruta, ficha:clinical_records!inner(no_ficha, patient_id)")
        .eq("ficha.patient_id", paciente).order("fecha", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b)),
  ])
  const enlaces = new Map<string, string>()
  if (imagenes.length) {
    const { data, error } = await supabase.storage.from(ESPACIO_IMAGENES).createSignedUrls(imagenes.map((i) => i.ruta), 8 * 3600)
    if (error) throw new Error(error.message)
    for (const e of data) if (e.path && e.signedUrl) enlaces.set(e.path, e.signedUrl)
  }
  return {
    estados: estados.map(({ ficha, ...e }) => ({ ...e, no_ficha: ficha.no_ficha })),
    imagenes: imagenes.map(({ ficha, ...i }) => ({ ...i, no_ficha: ficha.no_ficha, url: enlaces.get(i.ruta) ?? null })),
  }
}

export async function obtenerExpedientesResumen() {
  return todas<ExpedienteResumen>((a, b) =>
    supabase.from("clinical_records")
      .select("id, no_ficha, nombre_medico, motivo_consulta, paciente:patients(nombre, telefono)")
      .order("created_at", { ascending: false }).order("id").range(a, b),
  )
}

export async function obtenerTratamientos() {
  return todas<Tratamiento>((a, b) =>
    supabase.from("treatments")
      .select("id, no_tratamiento, record_id, fecha_tratamiento, pieza, tratamiento, valor")
      .order("fecha_tratamiento", { ascending: false }).order("id").range(a, b),
  )
}

export async function obtenerTratamientosReporte(rango: Rango) {
  return todas<TratamientoReporte>((a, b) =>
    supabase.from("treatments")
      .select("id, no_tratamiento, fecha_tratamiento, pieza, tratamiento, valor, expediente:clinical_records(no_ficha, nombre_medico, paciente:patients(nombre))")
      .gte("fecha_tratamiento", rango.desde).lte("fecha_tratamiento", rango.hasta)
      .order("fecha_tratamiento").order("id").range(a, b),
  )
}

export async function obtenerUsuarios(): Promise<Usuario[]> {
  const filas = await todas<Omit<Usuario, "roles"> & { user_roles: { role_id: string }[] }>((a, b) =>
    supabase.from("profiles")
      .select("id, codigo, nombre, apellido, telefono, email, direccion, usuario, bloqueado, user_roles(role_id)")
      .order("codigo").range(a, b),
  )
  return filas.map(({ user_roles, ...u }) => ({ ...u, roles: user_roles.map((r) => r.role_id) }))
}

export async function obtenerRoles() {
  return todas<Rol>((a, b) => supabase.from("roles").select("id, codigo, nombre, descripcion, sistema").order("created_at").order("codigo").range(a, b))
}

export async function obtenerRolesConPermisos(): Promise<RolConPermisos[]> {
  const filas = await todas<Rol & { role_permissions: { permission_id: string }[] }>((a, b) =>
    supabase.from("roles").select("id, codigo, nombre, descripcion, sistema, role_permissions(permission_id)")
      .order("created_at").order("codigo").range(a, b),
  )
  return filas.map(({ role_permissions, ...r }) => ({ ...r, permisos: role_permissions.map((p) => p.permission_id) }))
}

export async function obtenerPermisos() {
  return todas<Permiso>((a, b) => supabase.from("permissions").select("id, codigo, nombre, descripcion, activo, sistema").order("codigo").range(a, b))
}

export const EVENTOS_POR_PAGINA = 50

export async function obtenerAuditoria(filtros: { modulo?: string; accion?: string; usuario?: string; pagina: number }) {
  let q = supabase.from("audit_log")
    .select("id, created_at, tabla, registro_id, registro_codigo, accion, usuario_email, datos_anteriores, datos_nuevos", { count: "exact" })
  if (filtros.modulo) q = q.eq("tabla", filtros.modulo)
  if (filtros.accion) q = q.eq("accion", filtros.accion)
  if (filtros.usuario) q = q.ilike("usuario_email", `%${filtros.usuario.replace(/[%_\\]/g, "\\$&")}%`)
  const desde = (filtros.pagina - 1) * EVENTOS_POR_PAGINA
  const { data, count, error } = await q.order("id", { ascending: false }).range(desde, desde + EVENTOS_POR_PAGINA - 1)
  // Una página fuera de rango no es un fallo: simplemente no tiene filas.
  if (error && error.code !== "PGRST103") throw new Error(error.message)
  return { eventos: (data ?? []) as EventoAuditoria[], total: count ?? 0 }
}
