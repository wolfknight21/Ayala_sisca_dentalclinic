// Sirve la carpeta "out" como lo hace GitHub Pages, para probar la app publicada.
import { createReadStream, existsSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, normalize } from "node:path"

const BASE = process.env.NEXT_PUBLIC_RUTA_BASE ?? ""
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain" }

createServer((req, res) => {
  const { pathname, search } = new URL(req.url, "http://local")
  const enviar = (archivo, estado = 200) => {
    res.writeHead(estado, { "content-type": TIPOS[extname(archivo)] ?? "application/octet-stream" })
    createReadStream(archivo).pipe(res)
  }
  const ruta = join("out", normalize(decodeURIComponent(pathname.slice(BASE.length))))
  if (!pathname.startsWith(`${BASE}/`) || !ruta.startsWith("out") || !existsSync(ruta)) return enviar("out/404.html", 404)
  if (!statSync(ruta).isDirectory()) return enviar(ruta)
  if (!pathname.endsWith("/")) return res.writeHead(301, { location: `${pathname}/${search}` }).end()
  const indice = join(ruta, "index.html")
  enviar(existsSync(indice) ? indice : "out/404.html", existsSync(indice) ? 200 : 404)
}).listen(3000, "127.0.0.1")
