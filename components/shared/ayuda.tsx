"use client"

import { useState } from "react"
import { CircleHelp } from "lucide-react"

/** Círculo de "?" que muestra una explicación al pasar el mouse, al enfocarlo con el teclado o al tocarlo. */
export function Ayuda({ id, etiqueta, children }: { id: string; etiqueta: string; children: React.ReactNode }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <span className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && setAbierta(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setAbierta(false)}>
      <button type="button" aria-label={etiqueta} aria-describedby={id}
        className="rounded-full text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        onClick={() => setAbierta(true)} onFocus={() => setAbierta(true)} onBlur={() => setAbierta(false)}
        onKeyDown={(e) => e.key === "Escape" && setAbierta(false)}>
        <CircleHelp className="w-4 h-4" />
      </button>
      {/* El relleno inferior une el círculo con el cuadro para que no se cierre al mover el mouse hacia él. */}
      <span className={`absolute bottom-full -left-28 z-20 w-72 max-w-[75vw] pb-2 ${abierta ? "" : "invisible"}`}>
        <span id={id} role="tooltip" className="block rounded-lg border border-border bg-card p-3 text-xs leading-relaxed text-card-foreground shadow-lg">
          {children}
        </span>
      </span>
    </span>
  )
}
