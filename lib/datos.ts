import "server-only"
import { createClient } from "@/lib/supabase/server"
import type {
  Cita, Doctor, EventoAuditoria, Expediente, ExpedienteResumen, Paciente, Permiso, PiezaMarcada, Rol,
  RolConPermisos, Tratamiento, Usuario,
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

export async function obtenerCitas() {
  const s = await createClient()
  return todas<Cita>((a, b) =>
    s.from("appointments")
      .select("id, no_cita, fecha_cita, hora_inicio, hora_fin, paciente_nombre, telefono, tipo_consulta, doctor_id, doctor_nombre, estado")
      .order("fecha_cita").order("hora_inicio").order("id").range(a, b),
  )
}

export async function obtenerDoctores(): Promise<Doctor[]> {
  const s = await createClient()
  const { data, error } = await s.rpc("listar_doctores")
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function obtenerPacientes() {
  const s = await createClient()
  return todas<Paciente>((a, b) => s.from("patients").select("id, nombre, telefono").order("nombre").order("id").range(a, b))
}

export async function obtenerExpedientes(): Promise<Expediente[]> {
  const s = await createClient()
  const filas = await todas<
    Omit<Expediente, "odontograma"> & { tooth_conditions: { pieza: number; condicion: PiezaMarcada["condition"] }[] }
  >((a, b) =>
    s.from("clinical_records")
      .select("id, no_ficha, no_cita, nombre_medico, motivo_consulta, historia_medica, historia_odontologica, dolor_dentario, otras, evaluacion_oclusion, observaciones, created_at, paciente:patients(nombre, edad, sexo, telefono), tooth_conditions(pieza, condicion)")
      .order("created_at", { ascending: false }).order("id").range(a, b),
  )
  return filas.map(({ tooth_conditions, ...f }) => ({
    ...f,
    odontograma: tooth_conditions
      .map((t) => ({ id: t.pieza, condition: t.condicion }))
      .sort((x, y) => x.id - y.id),
  }))
}

export async function obtenerExpedientesResumen() {
  const s = await createClient()
  return todas<ExpedienteResumen>((a, b) =>
    s.from("clinical_records")
      .select("id, no_ficha, nombre_medico, motivo_consulta, paciente:patients(nombre, telefono)")
      .order("created_at", { ascending: false }).order("id").range(a, b),
  )
}

export async function obtenerTratamientos() {
  const s = await createClient()
  return todas<Tratamiento>((a, b) =>
    s.from("treatments")
      .select("id, no_tratamiento, record_id, fecha_tratamiento, pieza, tratamiento, valor")
      .order("fecha_tratamiento", { ascending: false }).order("id").range(a, b),
  )
}

export async function obtenerUsuarios(): Promise<Usuario[]> {
  const s = await createClient()
  const filas = await todas<Omit<Usuario, "roles"> & { user_roles: { role_id: string }[] }>((a, b) =>
    s.from("profiles")
      .select("id, codigo, nombre, apellido, telefono, email, direccion, usuario, bloqueado, user_roles(role_id)")
      .order("codigo").range(a, b),
  )
  return filas.map(({ user_roles, ...u }) => ({ ...u, roles: user_roles.map((r) => r.role_id) }))
}

export async function obtenerRoles() {
  const s = await createClient()
  return todas<Rol>((a, b) => s.from("roles").select("id, codigo, nombre, descripcion, sistema").order("created_at").order("codigo").range(a, b))
}

export async function obtenerRolesConPermisos(): Promise<RolConPermisos[]> {
  const s = await createClient()
  const filas = await todas<Rol & { role_permissions: { permission_id: string }[] }>((a, b) =>
    s.from("roles").select("id, codigo, nombre, descripcion, sistema, role_permissions(permission_id)")
      .order("created_at").order("codigo").range(a, b),
  )
  return filas.map(({ role_permissions, ...r }) => ({ ...r, permisos: role_permissions.map((p) => p.permission_id) }))
}

export async function obtenerPermisos() {
  const s = await createClient()
  return todas<Permiso>((a, b) => s.from("permissions").select("id, codigo, nombre, descripcion, activo, sistema").order("codigo").range(a, b))
}

export const EVENTOS_POR_PAGINA = 50

export async function obtenerAuditoria(filtros: { modulo?: string; accion?: string; usuario?: string; pagina: number }) {
  const s = await createClient()
  let q = s.from("audit_log")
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
