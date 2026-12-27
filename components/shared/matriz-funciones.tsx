import { Check, Minus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Permiso, RolConPermisos } from "@/lib/types"

/** El rol Administrativo siempre tiene todo; un permiso inactivo no da acceso a nadie más. */
const permite = (r: RolConPermisos, p: Permiso) => r.codigo === "ADM" || (p.activo && r.permisos.includes(p.id))

function Marca({ si, texto }: { si: boolean; texto: string }) {
  return si
    ? <span role="img" aria-label={`${texto}: sí`} className="inline-flex w-5 h-5 items-center justify-center rounded bg-primary text-primary-foreground"><Check className="w-3.5 h-3.5" /></span>
    : <span role="img" aria-label={`${texto}: no`} className="inline-flex w-5 h-5 items-center justify-center text-muted-foreground/50"><Minus className="w-3.5 h-3.5" /></span>
}

interface Props {
  roles: RolConPermisos[]; permisos: Permiso[]
  seleccion?: { elegidos: string[]; onCambio: (roles: string[]) => void }
}

/**
 * Lo que permite cada rol. Con `seleccion` se pueden asignar roles y "Este usuario"
 * muestra lo que podrá hacer la persona con los roles elegidos.
 * En pantallas anchas los roles van en filas para ocupar poco alto; en las demás, en columnas.
 */
export function MatrizFunciones(props: Props) {
  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="hidden xl:block"><RolesEnFilas {...props} /></div>
      <div className="xl:hidden"><RolesEnColumnas {...props} /></div>
    </div>
  )
}

function preparar({ roles, permisos, seleccion }: Props) {
  const elegidos = roles.filter((r) => seleccion?.elegidos.includes(r.id))
  return {
    fondo: (r: RolConPermisos) => (elegidos.includes(r) ? "bg-primary/10" : ""),
    resultado: !!seleccion && permisos.length > 0,
    podra: (p: Permiso) => elegidos.some((r) => permite(r, p)),
  }
}

function CasillaRol({ rol, seleccion }: { rol: RolConPermisos; seleccion: NonNullable<Props["seleccion"]> }) {
  const { elegidos, onCambio } = seleccion
  return (
    <Checkbox aria-label={`Rol ${rol.nombre}`} checked={elegidos.includes(rol.id)}
      onCheckedChange={(v) => onCambio(v ? [...elegidos, rol.id] : elegidos.filter((x) => x !== rol.id))} />
  )
}

function RolesEnFilas(props: Props) {
  const { roles, permisos, seleccion } = props
  const { fondo, resultado, podra } = preparar(props)
  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/50">
          <TableHead>Rol</TableHead>
          {permisos.map((p) => (
            <TableHead key={p.id} title={p.descripcion} className="h-auto px-1 py-2 text-center text-xs leading-tight whitespace-normal">
              {p.nombre} {!p.activo && <Badge variant="secondary">Inactivo</Badge>}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {roles.map((r) => (
          <TableRow key={r.id} className={fondo(r)}>
            <TableCell className="py-1.5 font-medium" title={r.descripcion}>
              {seleccion
                ? <label className="flex items-center gap-2 cursor-pointer"><CasillaRol rol={r} seleccion={seleccion} />{r.nombre}</label>
                : r.nombre}
            </TableCell>
            {permisos.map((p) => (
              <TableCell key={p.id} className="px-1 py-1.5 text-center"><Marca si={permite(r, p)} texto={`${r.nombre}, ${p.nombre}`} /></TableCell>
            ))}
          </TableRow>
        ))}
        {resultado && (
          <TableRow className="border-t-2 bg-secondary/50">
            <TableCell className="py-1.5 font-semibold">Este usuario</TableCell>
            {permisos.map((p) => (
              <TableCell key={p.id} className="px-1 py-1.5 text-center"><Marca si={podra(p)} texto={`Este usuario, ${p.nombre}`} /></TableCell>
            ))}
          </TableRow>
        )}
      </TableBody>
    </Table>
  )
}

function RolesEnColumnas(props: Props) {
  const { roles, permisos, seleccion } = props
  const { fondo, resultado, podra } = preparar(props)
  return (
    <Table className="text-xs sm:text-sm">
      <TableHeader>
        <TableRow className="bg-muted/50">
          <TableHead>Función</TableHead>
          {roles.map((r) => <TableHead key={r.id} title={r.descripcion} className={`px-1 text-center ${fondo(r)}`}>{r.nombre}</TableHead>)}
          {resultado && <TableHead className="px-1 text-center border-l whitespace-normal">Este usuario</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {seleccion && (
          <TableRow className="bg-secondary/50">
            <TableCell className="font-semibold">Asignar rol</TableCell>
            {roles.map((r) => <TableCell key={r.id} className={`text-center ${fondo(r)}`}><CasillaRol rol={r} seleccion={seleccion} /></TableCell>)}
            {resultado && <TableCell className="border-l" />}
          </TableRow>
        )}
        {permisos.map((p) => (
          <TableRow key={p.id}>
            <TableCell className="py-1 whitespace-normal" title={p.descripcion}>
              {p.nombre} {!p.activo && <Badge variant="secondary">Inactivo</Badge>}
            </TableCell>
            {roles.map((r) => (
              <TableCell key={r.id} className={`py-1 text-center ${fondo(r)}`}><Marca si={permite(r, p)} texto={`${r.nombre}, ${p.nombre}`} /></TableCell>
            ))}
            {resultado && <TableCell className="py-1 text-center border-l"><Marca si={podra(p)} texto={`Este usuario, ${p.nombre}`} /></TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
