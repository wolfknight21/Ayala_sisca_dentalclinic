import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function TarjetaAcceso({ titulo, descripcion, children }: {
  titulo: string; descripcion: string; children: React.ReactNode
}) {
  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4">
      <Card className="max-w-md w-full shadow-2xl entrar">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">{titulo}</CardTitle>
          <CardDescription>{descripcion}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  )
}
