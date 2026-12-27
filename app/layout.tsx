import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Toaster } from "sonner"
import { IconoPestana } from "@/components/shared/icono-pestana"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--fuente-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--fuente-mono" })

export const metadata: Metadata = {
  title: "SISCA · Clínica Dental Ayala",
  description: "Sistema de gestión de la Clínica Dental Ayala",
  robots: { index: false, follow: false },
  referrer: "strict-origin-when-cross-origin",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">
        <IconoPestana />
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  )
}
