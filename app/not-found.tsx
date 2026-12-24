import type { Metadata } from "next"
import { PublicLayout } from "@/components/layout/public-layout"
import { ButtonLink } from "@/components/ui/button"
import { PageMessage } from "@/components/ui/message"

export const metadata: Metadata = { title: "Página no encontrada - Keepel" }

export default function NotFound() {
  return (
    <PublicLayout>
      <PageMessage title="Esta página no existe" action={<ButtonLink href="/">Ir a inicio</ButtonLink>}>
        Puede que la dirección tenga un error o que la página se haya movido.
      </PageMessage>
    </PublicLayout>
  )
}
