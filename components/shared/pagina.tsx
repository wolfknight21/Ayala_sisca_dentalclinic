import { BackButton } from "./back-button"
import { PageHeader } from "./page-header"

export function Pagina({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/20 to-background">
      <PageHeader title={titulo} description={descripcion} />
      <main className="container mx-auto px-4 py-8">
        <BackButton />
        {children}
      </main>
    </div>
  )
}
