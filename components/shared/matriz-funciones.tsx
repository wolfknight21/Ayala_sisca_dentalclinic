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

/**
 * Funciones en filas y roles en columnas. Con `seleccion` se pueden asignar roles y
 * la última columna muestra lo que podrá hacer la persona con los roles elegidos.
 */
export function MatrizFunciones({ roles, permisos, seleccion }: {
  roles: RolConPermisos[]; permisos: Permiso[]
  seleccion?: { elegidos: string[]; onCambio: (roles: string[]) => void }
}) {
  const elegidos = roles.filter((r) => seleccion?.elegidos.includes(r.id))
  const fondo = (r: RolConPermisos) => (elegidos.includes(r) ? "bg-primary/10" : "")
  const resultado = seleccion && permisos.length > 0
  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Función</TableHead>
            {roles.map((r) => <TableHead key={r.id} title={r.descripcion} className={`text-center ${fondo(r)}`}>{r.nombre}</TableHead>)}
            {resultado && <TableHead className="text-center border-l">Este usuario</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {seleccion && (
            <TableRow className="bg-secondary/50">
              <TableCell className="font-semibold">Asignar rol</TableCell>
              {roles.map((r) => (
                <TableCell key={r.id} className={`text-center ${fondo(r)}`}>
                  <Checkbox aria-label={`Rol ${r.nombre}`} checked={seleccion.elegidos.includes(r.id)}
                    onCheckedChange={(v) => seleccion.onCambio(v ? [...seleccion.elegidos, r.id] : seleccion.elegidos.filter((x) => x !== r.id))} />
                </TableCell>
              ))}
              {resultado && <TableCell className="border-l" />}
            </TableRow>
          )}
          {permisos.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="whitespace-normal min-w-36" title={p.descripcion}>
                {p.nombre} {!p.activo && <Badge variant="secondary">Inactivo</Badge>}
              </TableCell>
              {roles.map((r) => (
                <TableCell key={r.id} className={`text-center ${fondo(r)}`}><Marca si={permite(r, p)} texto={`${r.nombre}, ${p.nombre}`} /></TableCell>
              ))}
              {resultado && (
                <TableCell className="text-center border-l"><Marca si={elegidos.some((r) => permite(r, p))} texto={`Este usuario, ${p.nombre}`} /></TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
