import type { Metadata } from "next"
import { AuthAlternative, AuthSeparator, AuthView } from "@/components/auth/auth-view"
import { GoogleSignInButton } from "@/components/auth/google-signin-button"
import { SignupForm } from "@/components/auth/signup-form"
import { TextLink } from "@/components/ui/text-link"

export const metadata: Metadata = { title: "Crear cuenta - Keepel" }

export default function SignUpPage() {
  return (
    <AuthView title="Crear cuenta">
      <SignupForm />
      <AuthSeparator />
      <GoogleSignInButton />
      <AuthAlternative>
        ¿Ya tienes cuenta? <TextLink href="/auth/login">Entra</TextLink>
      </AuthAlternative>
    </AuthView>
  )
}
