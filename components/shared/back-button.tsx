import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

export function BackButton() {
  return (
    <Button asChild variant="ghost" size="sm" className="mb-4">
      <Link href="/dashboard"><ArrowLeft /> Volver</Link>
    </Button>
  )
}
