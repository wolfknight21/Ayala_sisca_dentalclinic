import { BarChart3, Calendar, DatabaseBackup, FileText, History, Key, Settings, Shield, Stethoscope, Users } from "lucide-react"

/** Cada módulo exige un permiso. Las páginas y la base de datos lo comprueban por su cuenta. */
export const MODULOS = [
  { href: "/dashboard/citas", label: "Citas", permiso: "P006", icon: Calendar, titulo: "Gestión de Citas",
    descripcion: "Programa y administra las citas de los pacientes", color: "bg-teal-500/10 text-teal-500", grupo: "clinica" },
  { href: "/dashboard/expedientes", label: "Expedientes", permiso: "P007", icon: FileText, titulo: "Expedientes Clínicos",
    descripcion: "Fichas clínicas y odontogramas de pacientes", color: "bg-rose-500/10 text-rose-500", grupo: "clinica" },
  { href: "/dashboard/tratamientos", label: "Tratamientos", permiso: "P009", icon: Stethoscope, titulo: "Plan de Tratamientos",
    descripcion: "Gestión de tratamientos por paciente", color: "bg-amber-500/10 text-amber-500", grupo: "clinica" },
  { href: "/dashboard/reportes", label: "Reportes", permiso: "P010", icon: BarChart3, titulo: "Reportes",
    descripcion: "Citas y tratamientos por período, listos para PDF", color: "bg-violet-500/10 text-violet-500", grupo: "clinica" },
  { href: "/dashboard/usuarios", label: "Usuarios", permiso: "P001", icon: Users, titulo: "Gestión de Usuarios",
    descripcion: "Administra usuarios del sistema y asigna roles", color: "bg-primary/10 text-primary", grupo: "config" },
  { href: "/dashboard/roles", label: "Roles", permiso: "P002", icon: Shield, titulo: "Gestión de Roles",
    descripcion: "Define roles y configura sus permisos", color: "bg-chart-2/10 text-chart-2", grupo: "config" },
  { href: "/dashboard/permisos", label: "Permisos", permiso: "P003", icon: Key, titulo: "Gestión de Permisos",
    descripcion: "Configura los permisos del sistema", color: "bg-chart-3/10 text-chart-3", grupo: "config" },
  { href: "/dashboard/auditoria", label: "Auditoría", permiso: "P014", icon: History, titulo: "Historial y Auditoría",
    descripcion: "Consulta quién creó, editó o eliminó cada registro", color: "bg-indigo-500/10 text-indigo-500", grupo: "sistema" },
  { href: "/dashboard/configuracion", label: "Configuración", permiso: "P015", icon: Settings, titulo: "Configuración del Negocio",
    descripcion: "Nombre comercial, dirección, logotipo y contacto", color: "bg-slate-500/10 text-slate-500", grupo: "sistema" },
  { href: "/dashboard/copias", label: "Copias de seguridad", permiso: "P016", icon: DatabaseBackup, titulo: "Copias de Seguridad",
    descripcion: "Descarga todos los datos o restaura una copia", color: "bg-cyan-500/10 text-cyan-600", grupo: "sistema" },
] as const
