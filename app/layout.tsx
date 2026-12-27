import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Toaster } from "sonner"
import { RUTA_BASE } from "@/lib/supabase"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--fuente-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--fuente-mono" })

export const metadata: Metadata = {
  title: "SISCA · Clínica Dental Ayala",
  description: "Sistema de gestión de la Clínica Dental Ayala",
  robots: { index: false, follow: false },
  referrer: "strict-origin-when-cross-origin",
  icons: { icon: `${RUTA_BASE}/icon.svg`, apple: `${RUTA_BASE}/apple-icon.png` },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  )
}
