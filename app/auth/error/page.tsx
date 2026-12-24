import type { Metadata } from "next"
import { AuthView } from "@/components/auth/auth-view"
import { ButtonLink } from "@/components/ui/button"
import { getOAuthErrorMessage } from "@/lib/auth/oauth-error-message"

export const metadata: Metadata = { title: "No se pudo entrar - Keepel" }

interface AuthErrorPageProps {
  searchParams: Promise<{ error?: string | string[] }>
}

export default async function AuthErrorPage({ searchParams }: AuthErrorPageProps) {
  const { error } = await searchParams

  return (
    <AuthView title="No se pudo entrar" description={getOAuthErrorMessage(error)}>
      <ButtonLink href="/auth/login">Volver a entrar</ButtonLink>
    </AuthView>
  )
}
