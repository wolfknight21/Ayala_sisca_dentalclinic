import { z } from "zod"

const filas = z.array(z.record(z.string(), z.unknown()))

export const esquemaRespaldo = z.object({
  aplicacion: z.literal("SISCA"),
  version: z.literal(1),
  creado: z.string(),
  tablas: z.object({
    patients: filas, appointments: filas, clinical_records: filas,
    tooth_conditions: filas, treatments: filas, business_settings: filas,
  }),
})
export type Respaldo = z.infer<typeof esquemaRespaldo>
