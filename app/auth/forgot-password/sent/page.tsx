import type { Metadata } from "next"
import { AuthView } from "@/components/auth/auth-view"
import { ButtonLink } from "@/components/ui/button"

export const metadata: Metadata = { title: "Mira tu correo - Keepel" }

/** Says the same whether or not there is an account: nobody learns who uses Keepel by asking here. */
export default function ResetLinkSentPage() {
  return (
    <AuthView
      title="Mira tu correo"
      description="Si hay una cuenta con ese email, le hemos enviado un enlace para elegir otra contraseña. Caduca en una hora. Si no llega, mira en la carpeta de spam."
    >
      <ButtonLink href="/auth/login">Volver a entrar</ButtonLink>
    </AuthView>
  )
}
