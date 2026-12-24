import type { Metadata } from "next"
import { AuthAlternative, AuthSeparator, AuthView } from "@/components/auth/auth-view"
import { GoogleSignInButton } from "@/components/auth/google-signin-button"
import { PasswordLoginForm } from "@/components/auth/password-login-form"
import { TextLink } from "@/components/ui/text-link"
import { sanitizeInternalRedirect } from "@/lib/auth/redirects"

export const metadata: Metadata = { title: "Entrar - Keepel" }

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string | string[] }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { redirect } = await searchParams
  const redirectTo = sanitizeInternalRedirect(redirect)

  return (
    <AuthView title="Entrar">
      <PasswordLoginForm redirectTo={redirectTo} />
      <AuthSeparator />
      <GoogleSignInButton redirectTo={redirectTo} />
      <AuthAlternative>
        ¿Aún no tienes cuenta? <TextLink href="/auth/signup">Créala</TextLink>
      </AuthAlternative>
    </AuthView>
  )
}
