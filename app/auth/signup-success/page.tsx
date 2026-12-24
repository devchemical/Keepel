import type { Metadata } from "next"
import { AuthView } from "@/components/auth/auth-view"
import { ButtonLink } from "@/components/ui/button"

export const metadata: Metadata = { title: "Confirma tu email - Keepel" }

export default function SignUpSuccessPage() {
  return (
    <AuthView
      title="Confirma tu email"
      description="Te hemos enviado un enlace. Ábrelo para activar tu cuenta. Si no llega, mira en la carpeta de spam."
    >
      <ButtonLink href="/auth/login">Entrar</ButtonLink>
    </AuthView>
  )
}
