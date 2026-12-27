import { cn } from "@/lib/utils"

/** Logotipo del negocio, o el símbolo de SISCA si no se ha subido ninguno. */
export function Logo({ logo, nombre, className }: { logo: string | null; nombre: string; className?: string }) {
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={nombre} className={cn("object-contain rounded-lg", className)} />
  }
  return (
    <div className={cn("bg-primary rounded-full flex items-center justify-center", className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeLinejoin="round" className="w-1/2 h-1/2 text-primary-foreground" aria-hidden>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v8" />
        <path d="M16 12H8" />
      </svg>
    </div>
  )
}
