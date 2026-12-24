"use client"

import { Button } from "@/components/ui/button"
import { PageFailure } from "@/components/ui/message"

/** Rendered inside the authenticated application shell, so navigation stays available while the view recovers. */
export default function VehiclesError({ reset }: { reset: () => void }) {
  return (
    <PageFailure title="No se pudo cargar esta vista" action={<Button onClick={reset}>Volver a intentar</Button>}>
      La navegación sigue disponible. Vuelve a intentarlo para continuar.
    </PageFailure>
  )
}
