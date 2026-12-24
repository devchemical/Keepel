"use client"

import { Button } from "@/components/ui/button"
import { FormError } from "@/components/ui/notice"
import { TextLink } from "@/components/ui/text-link"
import { fixedInTransitions } from "@/components/ui/transition"
import styles from "./privacy-controls.module.css"

interface PrivacyConsentBannerProps {
  error: string | null
  isPending: boolean
  onAccept(): void
  onReject(): void
}

export function PrivacyConsentBanner({ error, isPending, onAccept, onReject }: PrivacyConsentBannerProps) {
  return (
    <section
      aria-label="Preferencias de privacidad"
      className={styles.banner}
      style={fixedInTransitions("privacy-banner")}
    >
      <div>
        <h2>Tu privacidad, tu elección</h2>
        <p>
          Keepel utiliza cookies necesarias para iniciar sesión y recordar tus preferencias. Solo enviaremos
          estadísticas anónimas y mínimas si aceptas la analítica opcional. Puedes cambiar tu decisión en cualquier
          momento. Consulta la <TextLink href="/privacidad">Política de Privacidad y Cookies</TextLink>.
        </p>
      </div>
      {error && <FormError>{error}</FormError>}
      <div className={styles.answers}>
        <Button variant="secondary" disabled={isPending} onClick={onReject}>
          Rechazar analítica
        </Button>
        <Button variant="secondary" disabled={isPending} onClick={onAccept}>
          Aceptar analítica
        </Button>
      </div>
    </section>
  )
}
