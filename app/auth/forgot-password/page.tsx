import type { Metadata } from "next"
import { AuthAlternative, AuthView } from "@/components/auth/auth-view"
import { ResetLinkForm } from "@/components/auth/reset-link-form"
import { TextLink } from "@/components/ui/text-link"

export const metadata: Metadata = { title: "Recuperar la contraseña - Keepel" }

export default function ForgotPasswordPage() {
  return (
    <AuthView
      title="Recuperar la contraseña"
      description="Escribe el email de tu cuenta y te enviaremos un enlace para elegir otra."
    >
      <ResetLinkForm />
      <AuthAlternative>
        ¿La has recordado? <TextLink href="/auth/login">Entra</TextLink>
      </AuthAlternative>
    </AuthView>
  )
}
