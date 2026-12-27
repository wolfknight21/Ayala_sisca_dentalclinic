/** @type {import('next').NextConfig} */
const nextConfig = {
  // Archivos estáticos para GitHub Pages: todo se consulta desde el navegador en Supabase.
  output: "export",
  trailingSlash: true,
  basePath: process.env.NEXT_PUBLIC_RUTA_BASE || undefined,
}

export default nextConfig
