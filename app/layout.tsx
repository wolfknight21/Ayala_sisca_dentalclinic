import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Toaster } from "sonner"
import { Pestana } from "@/components/shared/pestana"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--fuente-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--fuente-mono" })

export const metadata: Metadata = {
  description: "Sistema de gestión de la Clínica Dental Ayala",
  robots: { index: false, follow: false },
  referrer: "strict-origin-when-cross-origin",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">
        <Pestana />
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  )
}
