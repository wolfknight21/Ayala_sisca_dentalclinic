import { expect, test, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"

const URL_LOCAL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321"
if (!/127\.0\.0\.1|localhost/.test(URL_LOCAL)) throw new Error("Estas pruebas solo se ejecutan contra un Supabase local.")
const PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

const ADMIN = "admin@clinicaayala.test"
const DOCTORA = "ana@clinicaayala.test"
const ASISTENTE = "asis@clinicaayala.test"
const CLAVE = "Prueba-2026!"
const BASE = `http://127.0.0.1:3000${process.env.NEXT_PUBLIC_RUTA_BASE ?? ""}/`

test.describe.configure({ mode: "serial" })

async function entrar(page: Page, email: string, clave = CLAVE) {
  await page.goto("./")
  await page.getByLabel("Correo Electrónico").fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(clave)
  await page.getByRole("button", { name: "Iniciar Sesión" }).click()
}
const elegir = async (page: Page, campo: string, opcion: string | RegExp) => {
  await page.getByRole("combobox", { name: campo }).click()
  await page.getByRole("option", { name: opcion }).click()
}
const TITULOS: Record<string, string> = {
  Usuarios: "Gestión de Usuarios",
  Roles: "Gestión de Roles",
  Permisos: "Gestión de Permisos",
  Citas: "Gestión de Citas",
  Expedientes: "Expedientes Clínicos",
  Tratamientos: "Gestión de Tratamientos",
  Inicio: "Clínica Dental Ayala",
}
/** Abre un módulo desde el menú y espera a que cambie la pantalla. */
async function ir(page: Page, modulo: string) {
  await page.getByRole("link", { name: modulo, exact: true }).click()
  await expect(page.getByRole("heading", { level: 1, name: TITULOS[modulo] })).toBeVisible()
}
async function api(email: string) {
  const c = createClient(URL_LOCAL, PUBLICA, { auth: { persistSession: false } })
  const { error } = await c.auth.signInWithPassword({ email, password: CLAVE })
  expect(error).toBeNull()
  return c
}
async function crearUsuario(page: Page, nombre: string, apellido: string, email: string, rol: string) {
  await page.getByRole("button", { name: "Nuevo Usuario" }).click()
  await page.getByLabel("Nombre *").fill(nombre)
  await page.getByLabel("Apellido *").fill(apellido)
  await page.getByLabel("Email *").fill(email)
  await page.getByLabel("Contraseña *").fill(CLAVE)
  await page.getByRole("checkbox", { name: `Rol ${rol}` }).click()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText(`Usuario ${email} creado.`)).toBeVisible()
}

test("protege el panel y avisa credenciales incorrectas", async ({ page }) => {
  await page.goto("./dashboard/citas")
  await expect(page).toHaveURL(BASE)
  const boton = page.getByRole("button", { name: "Iniciar Sesión" })
  await expect(boton).toBeVisible()
  await page.waitForTimeout(800)
  expect(await boton.evaluate((b) => getComputedStyle(b).opacity)).toBe("1")
  await entrar(page, ADMIN, "incorrecta1")
  await expect(page.getByText("Credenciales incorrectas")).toBeVisible()
  await page.getByRole("button", { name: "Contactar soporte" }).click()
  await expect(page.getByRole("dialog")).toContainText("administrador")
})

test("Recordarme decide si la sesión sobrevive al cierre del navegador", async ({ page, context }) => {
  await entrar(page, ADMIN)
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  const guardada = () => page.evaluate(() => [localStorage, sessionStorage].map((a) => a.getItem("sisca-sesion") !== null))
  expect(await guardada()).toEqual([false, true])
  await page.reload()
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  await page.getByRole("button", { name: "Cerrar sesión" }).click()
  await expect(page).toHaveURL(BASE)
  expect(await guardada()).toEqual([false, false])
  await page.getByLabel("Recordarme").check()
  await page.getByLabel("Correo Electrónico").fill(ADMIN)
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE)
  await page.getByRole("button", { name: "Iniciar Sesión" }).click()
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  expect(await guardada()).toEqual([true, false])
  // Otra pestaña entra sin pedir contraseña, y cerrar sesión en una cierra ambas.
  const otra = await context.newPage()
  await otra.goto("./")
  await expect(otra.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  await otra.getByRole("button", { name: "Cerrar sesión" }).click()
  await expect(page).toHaveURL(BASE)
})

test("administrador crea usuarios y roles", async ({ page }) => {
  await entrar(page, ADMIN)
  await ir(page, "Usuarios")
  // La matriz muestra lo que permite cada rol y lo que podrá hacer la persona.
  const funcion = (n: string) => page.getByRole("img", { name: n, exact: true })
  await expect(funcion("Odontólogos, Gestionar Usuarios: no")).toBeVisible()
  await expect(funcion("Este usuario, Agendar Citas: no")).toBeVisible()
  await page.getByRole("checkbox", { name: "Rol Asistente" }).click()
  await expect(funcion("Este usuario, Agendar Citas: sí")).toBeVisible()
  await expect(funcion("Este usuario, Ver Auditoría: no")).toBeVisible()
  await crearUsuario(page, "Ana", "Martínez", DOCTORA, "Odontólogos")
  await crearUsuario(page, "Luis", "Soto", ASISTENTE, "Asistente")
  await page.getByLabel("Buscar por nombre").fill("martinez")
  await expect(page.locator("tbody").first().getByRole("row")).toHaveCount(1)

  // Correo repetido
  await page.getByLabel("Nombre *").fill("Otra")
  await page.getByLabel("Apellido *").fill("Ana")
  await page.getByLabel("Email *").fill(DOCTORA)
  await page.getByLabel("Contraseña *").fill(CLAVE)
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Ya existe un usuario con ese correo.")).toBeVisible()

  await ir(page, "Roles")
  await page.getByLabel("Código *").fill("rec")
  await page.getByLabel("Nombre *").fill("Recepción")
  await page.getByRole("checkbox", { name: "Asignar Agendar Citas" }).click()
  await expect(page.getByText("Permisos seleccionados: 1 de 14")).toBeVisible()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Rol Recepción guardado.")).toBeVisible()
  await page.getByRole("cell", { name: "REC", exact: true }).click()
  await expect(page.getByText("Permisos seleccionados: 1 de 14")).toBeVisible()
  await page.getByRole("button", { name: "Eliminar" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click()
  await expect(page.getByText("Rol eliminado.")).toBeVisible()

  await ir(page, "Permisos")
  await page.getByLabel("Código *").fill("P100")
  await page.getByLabel("Nombre *").fill("Prueba")
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Permiso P100 guardado.")).toBeVisible()
  await page.getByRole("cell", { name: "P100", exact: true }).click()
  await page.getByRole("button", { name: "Eliminar" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click()
  await expect(page.getByText("Permiso eliminado.")).toBeVisible()
})

test("citas: crear, choque de horario, editar sin cambiar de día, filtrar", async ({ page }) => {
  await entrar(page, ADMIN)
  await ir(page, "Citas")
  await expect(page.getByText("Todavía no hay citas registradas")).toBeVisible()
  const crear = async (paciente: string, inicio: string, fin: string) => {
    await page.getByLabel("Fecha Cita *").fill("2027-01-15")
    await page.getByLabel("Hora Inicio *").fill(inicio)
    await page.getByLabel("Hora Fin").fill(fin)
    await page.getByLabel("Paciente *", { exact: true }).fill(paciente)
    await page.getByLabel("Teléfono").fill("5555-0101")
    await elegir(page, "Tipo Consulta *", "Extracción")
    await elegir(page, "Doctor Asignado", "Ana Martínez")
    await page.getByRole("button", { name: "Guardar" }).click()
  }
  await crear("María García", "10:00", "11:00")
  await expect(page.getByText("Cita CIT001 guardada.")).toBeVisible()
  await expect(page.getByRole("cell", { name: "15/01/2027" })).toBeVisible()

  await crear("Carlos López", "10:30", "11:30")
  await expect(page.getByText("Ese doctor ya tiene una cita en ese horario")).toBeVisible()
  await page.getByLabel("Hora Inicio *").fill("11:00")
  await page.getByLabel("Hora Fin").fill("10:00")
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("La hora de fin debe ser posterior")).toBeVisible()
  await page.getByLabel("Hora Fin").fill("")
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Carlos López")).toBeVisible()

  await page.getByRole("cell", { name: "María García" }).click()
  await expect(page.getByLabel("Fecha Cita *")).toHaveValue("2027-01-15")
  await elegir(page, "Estado", "Completada")
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Cita CIT001 guardada.").first()).toBeVisible()
  await page.getByRole("button", { name: "Completadas" }).click()
  await expect(page.getByText("Mostrando 1 de 2 citas")).toBeVisible()
  await expect(page.getByRole("cell", { name: "Ana Martínez" })).toBeVisible()

  await ir(page, "Inicio")
  await expect(page.getByTestId("Completadas")).toHaveText("1")
  await expect(page.getByTestId("Pendientes")).toHaveText("1")
})

test("odontóloga: expediente, odontograma y tratamientos", async ({ page }) => {
  await entrar(page, DOCTORA)
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Usuarios", exact: true })).toHaveCount(0)
  await ir(page, "Expedientes")
  await page.getByRole("button", { name: "Nueva Ficha" }).click()
  await page.getByLabel("No Cita:").fill("cit001")
  await expect(page.getByLabel("Paciente:")).toHaveValue("María García")
  await expect(page.getByLabel("Nombre del Médico:")).toHaveValue("Ana Martínez")
  await page.getByLabel("Edad:").fill("35")
  await elegir(page, "Sexo:", "Femenino")
  await page.getByRole("checkbox", { name: "Diabetes" }).click()
  await page.getByRole("button", { name: /^Pieza 16/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Caries" }).click()
  await page.getByRole("button", { name: /^Pieza 38/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Corona" }).click()
  await page.getByRole("checkbox", { name: "Maloclusión Clase 2" }).click()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Expediente EXP001 guardado.")).toBeVisible()
  // La ficha sigue abierta para imprimirla, y no se imprime con cambios sin guardar.
  await expect(page.getByLabel("No Ficha:")).toHaveValue("EXP001")
  await page.getByLabel("Edad:").fill("36")
  await page.getByRole("button", { name: "Imprimir ficha" }).click()
  await expect(page.getByText("Hay cambios sin guardar.")).toBeVisible()
  await page.getByLabel("Edad:").fill("35")
  await page.getByRole("button", { name: "Imprimir ficha" }).click()
  await expect(page.locator("iframe#impresion")).toBeAttached()

  await page.reload()
  await page.getByRole("button", { name: "Editar EXP001" }).click()
  await expect(page.getByText("Pieza 16: Caries")).toBeVisible()
  await expect(page.getByRole("checkbox", { name: "Diabetes" })).toBeChecked()
  await expect(page.getByRole("checkbox", { name: "Maloclusión Clase 2" })).toBeChecked()
  await page.getByRole("button", { name: /^Pieza 38/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Normal" }).click()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByRole("cell", { name: "1 piezas" })).toBeVisible()

  await ir(page, "Tratamientos")
  for (const [texto, valor] of [["Endodoncia", "350.10"], ["Resina", "120.20"]]) {
    await elegir(page, "No Expediente:", /EXP001/)
    await elegir(page, "No Pieza:", "Pieza 16")
    await page.getByLabel("Tratamiento:", { exact: true }).fill(texto)
    await page.getByLabel(/^Valor/).fill(valor)
    await page.getByRole("button", { name: "Guardar" }).click()
    await expect(page.getByRole("cell", { name: texto })).toBeVisible()
  }
  await expect(page.getByText("Total: 470.30")).toBeVisible()
  const descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: /Exportar/ }).click()
  expect((await descarga).suggestedFilename()).toMatch(/^tratamientos-.*\.csv$/)

  // Un expediente con tratamientos no se puede borrar por accidente.
  await ir(page, "Expedientes")
  await page.getByRole("button", { name: "Eliminar EXP001" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click()
  await expect(page.getByText("tiene tratamientos registrados")).toBeVisible()
})

test("evolución del odontograma e imágenes del paciente", async ({ page }) => {
  // El primer registro pasa a una visita anterior; solo el servidor puede cambiar el historial.
  const servidor = createClient(URL_LOCAL, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
  const { data: movido } = await servidor.from("odontogram_history").update({ fecha: "2026-01-10" }).neq("fecha", "2000-01-01").select()
  expect(movido).toHaveLength(1)
  const c = await api(DOCTORA)
  expect((await c.from("odontogram_history").update({ fecha: "2020-01-01" }).neq("fecha", "2000-01-01").select()).error).not.toBeNull()

  await entrar(page, DOCTORA)
  await ir(page, "Expedientes")
  await page.getByRole("button", { name: "Editar EXP001" }).click()
  await expect(page.getByText("Este es el primer registro.")).toBeVisible()
  const estado = async (condicion: string) => {
    await page.getByRole("button", { name: /^Pieza 16/ }).click()
    await page.getByRole("dialog").getByRole("button", { name: condicion }).click()
    await page.getByRole("button", { name: "Guardar", exact: true }).click()
  }
  await estado("Tratamiento")
  const cambios = page.getByRole("list", { name: "Cambios" })
  await expect(cambios.getByRole("listitem")).toHaveText(["16 Caries Tratamiento"])
  await expect(page.getByRole("button", { name: "Antes, pieza 16: Caries (cambió)" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Después, pieza 16: Tratamiento (cambió)" })).toBeVisible()
  // Volver al estado anterior el mismo día no deja un cambio falso.
  await estado("Caries")
  await expect(cambios).toHaveCount(0)
  await estado("Tratamiento")
  await expect(cambios.getByRole("listitem")).toHaveCount(1)

  const subir = async (archivos: string[], tipo: string, fecha: string) => {
    await page.getByRole("button", { name: "Subir imagen" }).click()
    const d = page.getByRole("dialog")
    await d.getByLabel("Archivos").setInputFiles(archivos)
    await elegir(page, "Tipo", tipo)
    await d.getByLabel("Fecha").fill(fecha)
    await elegir(page, "Pieza", "Pieza 16")
    await d.getByLabel("Nota").fill("Control")
    await d.getByRole("button", { name: "Subir", exact: true }).click()
  }
  await subir(["README.md"], "Radiografía", "2026-01-10")
  await expect(page.getByText('No se pudo leer "README.md"')).toBeVisible()
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click()
  await subir(["public/apple-icon.png"], "Radiografía", "2026-01-10")
  await expect(page.getByText("Imagen guardada.")).toBeVisible()
  await subir(["public/apple-icon.png", "public/apple-icon.png"], "Fotografía", "2026-03-10")
  await expect(page.getByText("2 imágenes guardadas.")).toBeVisible()
  const lista = page.getByRole("list", { name: "Imágenes del paciente" })
  await expect(lista.getByRole("listitem")).toHaveCount(3)
  await expect.poll(() => lista.getByRole("img").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)

  await page.getByRole("checkbox", { name: /^Comparar Fotografía/ }).first().click()
  await page.getByRole("checkbox", { name: /^Comparar Radiografía/ }).click()
  await page.getByRole("button", { name: "Comparar (2 de 2)" }).click()
  await expect(page.getByRole("dialog").locator("figure img")).toHaveCount(2)
  await expect(page.getByRole("dialog").getByRole("figure").first()).toContainText("Radiografía, pieza 16, 10/01/2026")
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: /^Ver Fotografía/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click()
  await expect(page.getByText("Imagen eliminada.")).toBeVisible()
  await expect(lista.getByRole("listitem")).toHaveCount(2)
  // El archivo se borra con la imagen, y uno que sigue en la ficha no se puede borrar aparte.
  const { data: filas } = await c.from("clinical_images").select("record_id, ruta")
  const espacio = c.storage.from("imagenes-clinicas")
  await expect.poll(async () => (await espacio.list(filas![0].record_id)).data?.length).toBe(2)
  await espacio.remove([filas![0].ruta])
  expect((await espacio.list(filas![0].record_id)).data).toHaveLength(2)
})

test("ficha del paciente y reportes en PDF", async ({ page }) => {
  await entrar(page, ADMIN)
  await ir(page, "Expedientes")
  const guardado = async (boton: string, nombre: RegExp, ruta: string) => {
    const espera = page.waitForEvent("download")
    await page.getByRole("button", { name: boton }).click()
    const d = await espera
    expect(d.suggestedFilename()).toMatch(nombre)
    await d.saveAs(ruta)
    expect(readFileSync(ruta).subarray(0, 5).toString()).toBe("%PDF-")
  }
  await guardado("PDF de EXP001", /^ficha-EXP001\.pdf$/, "test-results/ficha.pdf")
  await page.getByRole("button", { name: "Editar EXP001" }).click()
  await expect(page.getByRole("row", { name: "Total 470.30" })).toBeVisible()
  await guardado("Descargar PDF", /^ficha-EXP001\.pdf$/, "test-results/ficha-abierta.pdf")
  // Imprimir va al final: el diálogo de impresión detiene la página.
  await page.getByRole("button", { name: "Imprimir EXP001" }).click()
  await expect(page.locator("iframe#impresion")).toBeAttached()

  await page.goto("./dashboard/reportes?desde=2026-01-01&hasta=2027-12-31")
  await expect(page.getByRole("row", { name: /^Completada 1$/ })).toBeVisible()
  await expect(page.getByRole("row", { name: "Ana Martínez (2) 470.30" })).toBeVisible()
  await guardado("Descargar PDF", /^reporte-2026-01-01-a-2027-12-31\.pdf$/, "test-results/reporte.pdf")
  await page.goto("./dashboard/reportes?desde=2020-01-01&hasta=2020-01-31")
  await expect(page.getByText("No hay citas ni tratamientos en este período.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Descargar PDF" })).toBeDisabled()
})

test("copias: descargar, Excel, restaurar y rechazar archivos ajenos", async ({ page }) => {
  const c = await api(ADMIN)
  const contenido = async () => {
    const { data } = await c.rpc("exportar_respaldo")
    // La fecha de edición del negocio cambia al restaurar; lo demás debe ser idéntico.
    return JSON.stringify({ ...data.tablas, business_settings: data.tablas.business_settings.map((b: object) => ({ ...b, updated_at: "" })) })
  }
  const antes = await contenido()
  await entrar(page, ADMIN)
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  await page.goto("./dashboard/copias")
  await expect(page.getByText("nunca")).toBeVisible()
  let descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: "Descargar todo en Excel" }).click()
  await (await descarga).saveAs("test-results/copia.xlsx")
  expect(readFileSync("test-results/copia.xlsx").subarray(0, 2).toString()).toBe("PK")
  descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: /Descargar imágenes/ }).click()
  await (await descarga).saveAs("test-results/imagenes.zip")
  const zip = readFileSync("test-results/imagenes.zip").toString("latin1")
  expect(zip.match(/EXP001[^/]*\/2026-0[13]-10[^/]*?\.jpg/g)!.length).toBeGreaterThanOrEqual(2)
  descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: /Descargar copia completa/ }).click()
  await (await descarga).saveAs("test-results/copia.json")
  await expect(page.getByText("nunca")).toHaveCount(0)

  // Se pierden datos y aparecen otros: restaurar deja todo como en la copia.
  await c.from("treatments").delete().eq("tratamiento", "Resina")
  await c.from("clinical_images").delete().eq("tipo", "Radiografía")
  await c.from("appointments").update({ estado: "Cancelada" }).eq("no_cita", "CIT001")
  await c.from("patients").insert({ nombre: "Paciente Posterior" })
  expect(await contenido()).not.toBe(antes)

  const archivo = page.getByLabel("Archivo de la copia")
  const restaurar = page.getByRole("button", { name: "Restaurar", exact: true })
  await archivo.setInputFiles({ name: "otro.json", mimeType: "application/json", buffer: Buffer.from("{}") })
  await expect(page.getByText("El archivo no es una copia de seguridad de este sistema.")).toBeVisible()
  await expect(restaurar).toBeDisabled()

  // Una copia dañada no cambia nada.
  const danada = JSON.parse(readFileSync("test-results/copia.json", "utf8"))
  danada.tablas.patients = []
  const previo = await contenido()
  expect((await c.rpc("restaurar_respaldo", { datos: danada })).error).not.toBeNull()
  expect(await contenido()).toBe(previo)

  await archivo.setInputFiles("test-results/copia.json")
  await expect(page.getByText("1 pacientes, 2 citas, 1 expedientes y 2 tratamientos")).toBeVisible()
  await restaurar.click()
  descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: "Restaurar copia" }).click()
  expect((await descarga).suggestedFilename()).toMatch(/^copia-de-seguridad-.*\.json$/)
  await expect(page.getByText("Copia restaurada.")).toBeVisible()
  expect(await contenido()).toBe(antes)

  // Una copia de antes de la evolución también sirve: el historial empieza con el estado de la copia.
  const vieja = JSON.parse(readFileSync("test-results/copia.json", "utf8"))
  delete vieja.tablas.odontogram_history
  delete vieja.tablas.clinical_images
  expect((await c.rpc("restaurar_respaldo", { datos: vieja })).error).toBeNull()
  expect((await c.from("odontogram_history").select("piezas")).data).toEqual([{ piezas: [{ id: 16, condition: "tratamiento" }] }])
  expect((await c.rpc("restaurar_respaldo", { datos: JSON.parse(readFileSync("test-results/copia.json", "utf8")) })).error).toBeNull()
  expect(await contenido()).toBe(antes)

  // La numeración sigue y la restauración queda como un solo evento.
  const { data: nueva } = await c.from("treatments").select("record_id").limit(1).single()
  const { data: t } = await c.from("treatments").insert({ record_id: nueva!.record_id, fecha_tratamiento: "2027-01-20", tratamiento: "Limpieza", valor: 1 }).select().single()
  expect(t.no_tratamiento).toBe("TRT003")
  await c.from("treatments").delete().eq("id", t.id)
  const { data: eventos } = await c.from("audit_log").select("accion, usuario_email").order("id", { ascending: false }).eq("accion", "RESTAURAR")
  expect(eventos).toEqual(Array(3).fill({ accion: "RESTAURAR", usuario_email: ADMIN }))
})

test("asistente: solo citas, sin eliminar, en pantalla y en la base", async ({ page }) => {
  await entrar(page, ASISTENTE)
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Expedientes", exact: true })).toHaveCount(0)
  for (const ruta of ["expedientes", "tratamientos", "usuarios", "roles", "permisos", "auditoria", "configuracion", "reportes", "copias"]) {
    await page.goto(`./dashboard/${ruta}`)
    await expect(page.getByText("Tu rol no tiene acceso a ese módulo")).toBeVisible()
  }
  await page.goto("./dashboard/citas")
  await page.getByRole("cell", { name: "Carlos López" }).click()
  await expect(page.getByRole("button", { name: "Eliminar" })).toHaveCount(0)

  const c = await api(ASISTENTE)
  for (const t of ["clinical_records", "tooth_conditions", "odontogram_history", "clinical_images", "treatments", "audit_log", "roles", "permissions", "role_permissions"]) {
    expect((await c.from(t).select("*")).data, t).toEqual([])
  }
  const jpg = new Blob(["x"], { type: "image/jpeg" })
  const ficha = (await (await api(ADMIN)).from("clinical_images").select("ruta, record_id").limit(1).single()).data!
  expect((await c.storage.from("imagenes-clinicas").download(ficha.ruta)).error).not.toBeNull()
  expect((await c.storage.from("imagenes-clinicas").upload("prueba/x.jpg", jpg)).error).not.toBeNull()
  expect((await c.rpc("anotar_odontograma", { rid: ficha.record_id })).error).not.toBeNull()
  expect((await c.from("profiles").select("id")).data).toHaveLength(1)
  expect((await c.from("appointments").delete().neq("no_cita", "").select()).data).toEqual([])
  const yo = (await c.auth.getUser()).data.user!.id
  expect((await c.from("user_roles").insert({ user_id: yo, role_id: crypto.randomUUID() })).error).not.toBeNull()
  expect((await c.from("profiles").update({ bloqueado: false }).eq("id", yo).select()).data).toEqual([])
  expect((await c.rpc("asignar_primer_admin", { correo: ASISTENTE })).error).not.toBeNull()
  expect((await c.rpc("exportar_respaldo")).error?.message).toContain("No tienes permiso")
  expect((await c.rpc("restaurar_respaldo", { datos: {} })).error?.message).toContain("No tienes permiso")

  const intento = await c.functions.invoke("usuarios", { body: { accion: "eliminar", id: yo } })
  expect(intento.data).toEqual({ ok: false, error: "No tienes permiso para gestionar usuarios." })

  const anonimo = createClient(URL_LOCAL, PUBLICA, { auth: { persistSession: false } })
  for (const t of ["patients", "appointments", "profiles", "clinical_records", "odontogram_history", "clinical_images", "audit_log"]) {
    expect((await anonimo.from(t).select("*")).data ?? [], t).toEqual([])
  }
  expect((await anonimo.rpc("mi_sesion")).error).not.toBeNull()
  expect((await anonimo.rpc("exportar_respaldo")).error).not.toBeNull()
  expect((await anonimo.functions.invoke("usuarios", { body: { accion: "eliminar", id: yo } })).data.ok).toBe(false)

  // Quien se registre por su cuenta no obtiene ningún acceso.
  await anonimo.auth.signUp({ email: "intruso@clinicaayala.test", password: CLAVE })
  for (const t of ["patients", "appointments", "clinical_records", "treatments", "roles", "audit_log"]) {
    expect((await anonimo.from(t).select("*")).data ?? [], t).toEqual([])
  }
})

test("gestor de usuarios no puede escalar a administrador", async () => {
  const admin = await api(ADMIN)
  const { data: rol } = await admin.from("roles").insert({ codigo: "GES", nombre: "Gestor" }).select().single()
  const { data: permisos } = await admin.from("permissions").select("id, codigo").in("codigo", ["P001", "P002"])
  await admin.from("role_permissions").insert(permisos!.map((p) => ({ role_id: rol.id, permission_id: p.id })))
  const { data: asis } = await admin.from("profiles").select("id").eq("email", ASISTENTE).single()
  await admin.from("user_roles").insert({ user_id: asis!.id, role_id: rol.id })

  const c = await api(ASISTENTE)
  const { data: roles } = await c.from("roles").select("id, codigo")
  const id = (x: string) => roles!.find((r) => r.codigo === x)!.id
  expect((await c.from("user_roles").insert({ user_id: asis!.id, role_id: id("ADM") })).error).not.toBeNull()
  expect((await c.from("user_roles").insert({ user_id: asis!.id, role_id: id("ODO") })).error).not.toBeNull()
  const { data: p8 } = await admin.from("permissions").select("id").eq("codigo", "P008").single()
  expect((await c.from("role_permissions").insert({ role_id: id("GES"), permission_id: p8!.id })).error).not.toBeNull()
  const { data: jefe } = await admin.from("profiles").select("id").eq("email", ADMIN).single()
  expect((await c.from("profiles").update({ bloqueado: true }).eq("id", jefe!.id).select()).data).toEqual([])

  // Tampoco se puede quedar el sistema sin administrador.
  const quitar = await admin.from("user_roles").delete().eq("user_id", jefe!.id).eq("role_id", id("ADM")).select()
  expect(quitar.error?.message).toContain("al menos un administrador")
  await admin.from("user_roles").delete().eq("user_id", asis!.id).eq("role_id", rol.id)
  expect((await admin.from("roles").delete().eq("id", rol.id).select()).data).toHaveLength(1)
})

test("bloquear corta el acceso de inmediato y eliminar queda en auditoría", async ({ page, browser }) => {
  const otro = await (await browser.newContext({ baseURL: BASE })).newPage()
  await entrar(otro, ASISTENTE)
  await expect(otro.getByRole("heading", { name: "Panel de Control" })).toBeVisible()

  await entrar(page, ADMIN)
  await ir(page, "Usuarios")
  await page.getByRole("cell", { name: ASISTENTE }).click()
  await expect(page.getByRole("tooltip")).toBeHidden()
  await page.getByRole("button", { name: "Ayuda sobre el bloqueo" }).hover()
  await expect(page.getByRole("tooltip")).toContainText("su cuenta y su historial se conservan")
  await page.getByLabel("Bloqueado").click()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText(`Usuario ${ASISTENTE} guardado.`)).toBeVisible()
  await otro.goto("./dashboard/citas")
  await expect(otro.getByText("Citas registradas")).toHaveCount(0)
  await expect(otro.getByLabel("Fecha Cita *")).toHaveCount(0)
  const nuevo = await (await browser.newContext({ baseURL: BASE })).newPage()
  await entrar(nuevo, ASISTENTE)
  await expect(nuevo.getByText("Tu usuario está bloqueado")).toBeVisible()

  await page.getByRole("cell", { name: ASISTENTE }).click()
  await page.getByRole("button", { name: "Eliminar" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click()
  await expect(page.getByText("Usuario eliminado.")).toBeVisible()
  await page.goto("./dashboard/auditoria?modulo=profiles&accion=ELIMINAR")
  await expect(page.getByRole("row").nth(1)).toContainText(ADMIN)
})

test("configuración del negocio se refleja en el inicio de sesión y en la pestaña", async ({ page, context, browser }) => {
  await entrar(page, ADMIN)
  await page.getByRole("button", { name: "Menú del usuario" }).click()
  await page.getByRole("menuitem", { name: "Configuración" }).click()
  await page.getByLabel("Nombre comercial *").fill("Clínica Ayala Prueba")
  await page.getByLabel("Correo de soporte").fill("soporte@clinicaayala.test")
  await page.locator("input[type=file]").setInputFiles("public/apple-icon.png")
  await expect(page.getByRole("button", { name: "Quitar" })).toBeVisible()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(page.getByText("Configuración guardada.")).toBeVisible()
  // El icono de la pestaña sigue al logotipo guardado, aquí y en las demás pestañas.
  const icono = (p: Page) => p.locator('link[rel="icon"]')
  const otra = await context.newPage()
  await otra.goto("./")
  for (const p of [page, otra]) {
    await expect(icono(p)).toHaveAttribute("href", /^data:image\/png/)
    await expect(p).toHaveTitle("Clínica Ayala Prueba")
  }
  await expect(page.getByRole("link", { name: "Clínica Ayala Prueba" }).getByText("Clínica Ayala Prueba")).toBeVisible()
  await page.getByRole("button", { name: "Quitar" }).click()
  await page.getByRole("button", { name: "Guardar" }).click()
  for (const p of [page, otra]) await expect(icono(p)).toHaveAttribute("href", /icon\.svg$/)
  await otra.close()
  await page.locator("input[type=file]").setInputFiles("public/apple-icon.png")
  await expect(page.getByRole("button", { name: "Quitar" })).toBeVisible()
  await page.getByRole("button", { name: "Guardar" }).click()
  await expect(icono(page)).toHaveAttribute("href", /^data:image\/png/)
  await page.getByRole("button", { name: "Menú del usuario" }).click()
  await page.getByRole("menuitem", { name: "Cerrar Sesión" }).click()
  await expect(page.getByText("Clínica Ayala Prueba", { exact: true })).toBeVisible()
  await expect(page.getByRole("img", { name: "Clínica Ayala Prueba" })).toBeVisible()
  // Con el servidor lento aparece de una vez el logotipo guardado; en la primera visita, un espacio vacío.
  const nueva = await (await browser.newContext()).newPage()
  for (const p of [page, nueva]) await p.route("**/business_settings*", () => {})
  await page.reload()
  await expect(page.getByRole("img", { name: "Clínica Ayala Prueba" })).toBeVisible()
  await nueva.goto(BASE)
  await expect(nueva.getByLabel("Correo Electrónico")).toBeVisible()
  await expect(nueva.locator(".bg-primary.rounded-full")).toHaveCount(0)
  await nueva.context().close()
  await page.getByRole("button", { name: "Contactar soporte" }).click()
  await expect(page.getByRole("link", { name: "soporte@clinicaayala.test" })).toBeVisible()
})

test("recuperar contraseña por correo", async ({ page, request }) => {
  await page.goto("./auth/recuperar")
  await page.getByLabel("Correo Electrónico").fill(DOCTORA)
  await page.getByRole("button", { name: "Enviar enlace" }).click()
  await expect(page.getByText("Si el correo está registrado")).toBeVisible()
  const { messages } = await (await request.get(`http://127.0.0.1:54324/api/v1/search?query=to:${DOCTORA}`)).json()
  const { Text } = await (await request.get(`http://127.0.0.1:54324/api/v1/message/${messages[0].ID}`)).json()
  await page.goto(Text.match(/https?:\/\/[^\s)]+verify[^\s)]+/)[0])
  await page.getByLabel("Contraseña nueva").fill("Nueva-Clave-26")
  await page.getByLabel("Repite la contraseña").fill("Nueva-Clave-26")
  await page.getByRole("button", { name: "Guardar contraseña" }).click()
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
})

test("cierra la sesión por inactividad", async ({ page }) => {
  await entrar(page, ADMIN)
  await expect(page.getByRole("heading", { name: "Panel de Control" })).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem("sisca_actividad", String(Date.now() - 31 * 60_000))
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await expect(page.getByText("Cerramos tu sesión por inactividad.")).toBeVisible()
})

test("menú en celular y pantallas sin desborde", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await entrar(page, ADMIN)
  await page.getByRole("button", { name: "Abrir menú" }).click()
  await ir(page, "Tratamientos")
  await expect(page.getByRole("heading", { name: "Gestión de Tratamientos" })).toBeVisible()
  for (const r of ["", "/citas", "/expedientes", "/tratamientos", "/usuarios", "/roles", "/permisos", "/auditoria", "/reportes", "/copias"]) {
    await page.goto(`./dashboard${r}`)
    for (const width of [390, 820, 1366, 2560]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${r || "panel"} a ${width}`).toBe(true)
    }
  }
})
