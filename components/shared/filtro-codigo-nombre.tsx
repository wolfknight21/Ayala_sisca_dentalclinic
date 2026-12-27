"use client"

import { Eraser } from "lucide-react"
import { Campo } from "@/components/shared/campo"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export interface Filtro { codigo: string; nombre: string }

/** Filtra mientras se escribe. */
export function FiltroCodigoNombre({ titulo, valor, onCambio }: { titulo: string; valor: Filtro; onCambio: (f: Filtro) => void }) {
  return (
    <Card className="entrar border-border/50">
      <CardHeader><CardTitle className="text-lg">{titulo}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <Campo etiqueta="Buscar por código" placeholder="Ingrese código" valor={valor.codigo} onCambio={(v) => onCambio({ ...valor, codigo: v })} />
        <Campo etiqueta="Buscar por nombre" placeholder="Ingrese nombre" valor={valor.nombre} onCambio={(v) => onCambio({ ...valor, nombre: v })} />
        <Button onClick={() => onCambio({ codigo: "", nombre: "" })} variant="outline" className="w-full"><Eraser /> Limpiar</Button>
      </CardContent>
    </Card>
  )
}
