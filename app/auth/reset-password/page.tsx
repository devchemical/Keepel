import type { Metadata } from "next"
import { AuthView } from "@/components/auth/auth-view"
import { ResetPasswordForm } from "@/components/auth/reset-password-form"
import { ButtonLink } from "@/components/ui/button"

const UNUSABLE_TITLE = "El enlace ya no sirve"
const TITLE = "Elige otra contraseña"

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string | string[] }>
}

async function readToken({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams
  return typeof token === "string" && token ? token : null
}

export async function generateMetadata(props: ResetPasswordPageProps): Promise<Metadata> {
  return { title: `${(await readToken(props)) ? TITLE : UNUSABLE_TITLE} - Keepel` }
}

export default async function ResetPasswordPage(props: ResetPasswordPageProps) {
  const token = await readToken(props)

  // The form also comes here, without the token, when the link turns out to be spent.
  if (!token)
    return (
      <AuthView
        title={UNUSABLE_TITLE}
        description="Cada enlace funciona una sola vez y caduca en una hora. Pide otro para elegir tu contraseña."
      >
        <ButtonLink href="/auth/forgot-password">Pedir otro enlace</ButtonLink>
      </AuthView>
    )

  return (
    <AuthView
      title={TITLE}
      description="Al guardarla se cerrará tu sesión en todos los dispositivos y entrarás con la nueva."
    >
      <ResetPasswordForm token={token} />
    </AuthView>
  )
}
