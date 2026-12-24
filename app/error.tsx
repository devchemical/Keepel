"use client"

import { PublicLayout } from "@/components/layout/public-layout"
import { Button } from "@/components/ui/button"
import { PageFailure } from "@/components/ui/message"

/** Any page without an `error.tsx` closer to it. */
export default function PageError({ unstable_retry: retry }: { unstable_retry: () => void }) {
  return (
    <PublicLayout>
      <PageFailure title="No se pudo cargar esta página" action={<Button onClick={retry}>Volver a intentar</Button>}>
        Vuelve a intentarlo. Si sigue igual, espera unos minutos.
      </PageFailure>
    </PublicLayout>
  )
}
