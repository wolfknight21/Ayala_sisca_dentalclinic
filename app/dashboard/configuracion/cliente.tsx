"use client"

import { useState } from "react"
import { ImagePlus, Loader2, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Campo } from "@/components/shared/campo"
import { Logo } from "@/components/shared/logo"
import { Pagina } from "@/components/shared/pagina"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { guardarNegocio } from "@/lib/actions/administracion"
import type { Negocio } from "@/lib/types"
import { useAccion } from "@/lib/usar-accion"

/** Reduce la imagen a 256 px para que la app siga cargando rápido. */
async function prepararLogo(archivo: File): Promise<string> {
  const img = await createImageBitmap(archivo)
  const escala = Math.min(1, 256 / Math.max(img.width, img.height))
  const lienzo = document.createElement("canvas")
  lienzo.width = Math.max(1, Math.round(img.width * escala))
  lienzo.height = Math.max(1, Math.round(img.height * escala))
  lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height)
  return lienzo.toDataURL("image/png")
}

export function ConfiguracionCliente({ negocio }: { negocio: Negocio }) {
  const { pendiente, ejecutar } = useAccion()
  const [form, setForm] = useState({
    nombre_comercial: negocio.nombre_comercial, direccion: negocio.direccion ?? "", telefono: negocio.telefono ?? "",
    correo_soporte: negocio.correo_soporte ?? "", moneda: negocio.moneda, logo: negocio.logo,
  })
  const poner = (cambios: Partial<typeof form>) => setForm((f) => ({ ...f, ...cambios }))

  const elegir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    e.target.value = ""
    if (!archivo) return
    try {
      poner({ logo: await prepararLogo(archivo) })
    } catch {
      toast.error("No se pudo leer la imagen. Usa un archivo PNG, JPG o WebP.")
    }
  }

  return (
    <Pagina titulo="Configuración del Negocio" descripcion="Datos que se muestran en el sistema y al iniciar sesión">
      <Card className="entrar border-border/50 max-w-2xl">
        <CardHeader><CardTitle className="text-lg">Datos de la clínica</CardTitle></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); ejecutar(() => guardarNegocio(form)) }}>
            <div className="flex flex-wrap items-center gap-4">
              <Logo logo={form.logo} nombre={form.nombre_comercial} className="w-20 h-20" />
              <Button asChild variant="outline" size="sm">
                <label className="cursor-pointer focus-within:ring-2">
                  <ImagePlus /> Elegir logotipo
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={elegir} />
                </label>
              </Button>
              {form.logo && (
                <Button type="button" variant="ghost" size="sm" onClick={() => poner({ logo: null })}><Trash2 /> Quitar</Button>
              )}
            </div>
            <Campo etiqueta="Nombre comercial *" required maxLength={100} valor={form.nombre_comercial} onCambio={(v) => poner({ nombre_comercial: v })} />
            <Campo etiqueta="Dirección" valor={form.direccion} onCambio={(v) => poner({ direccion: v })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Campo etiqueta="Teléfono" type="tel" valor={form.telefono} onCambio={(v) => poner({ telefono: v })} />
              <Campo etiqueta="Símbolo de moneda *" required maxLength={5} valor={form.moneda} onCambio={(v) => poner({ moneda: v })} />
            </div>
            <Campo etiqueta="Correo de soporte" type="email" placeholder="Se muestra en Contactar soporte" valor={form.correo_soporte} onCambio={(v) => poner({ correo_soporte: v })} />
            <Button disabled={pendiente}>{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar</Button>
          </form>
        </CardContent>
      </Card>
    </Pagina>
  )
}
