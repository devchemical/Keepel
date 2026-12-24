"use client"

// The root layout has failed: nothing of it is left, not even the font or the chosen theme.
import "./globals.css"
import { Button } from "@/components/ui/button"
import { PageFailure } from "@/components/ui/message"

export default function GlobalError() {
  return (
    <html lang="es">
      <body>
        <title>No se pudo abrir Keepel</title>
        <main>
          <PageFailure
            title="No se pudo abrir Keepel"
            action={<Button onClick={() => window.location.reload()}>Recargar página</Button>}
          >
            Recarga la página. Si sigue igual, espera unos minutos.
          </PageFailure>
        </main>
      </body>
    </html>
  )
}
