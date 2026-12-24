"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { FormError } from "@/components/ui/notice"
import { TextLink } from "@/components/ui/text-link"
import type { PrivacyConsentPreference } from "@/lib/privacy/consent"
import styles from "./privacy-controls.module.css"

interface PrivacyPreferencesDialogProps {
  error: string | null
  isOpen: boolean
  isPending: boolean
  preference: PrivacyConsentPreference
  onAccept(): void
  onClose(): void
  onOpenChange(open: boolean): void
  onReject(): void
}

export function PrivacyPreferencesDialog({
  error,
  isOpen,
  isPending,
  preference,
  onAccept,
  onClose,
  onOpenChange,
  onReject,
}: PrivacyPreferencesDialogProps) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
      size="large"
      title="Preferencias de privacidad"
      description="Las cookies necesarias siempre están activas. La analítica anónima es opcional y solo registra contadores de accesos y cierres de sesión completados, sin identificarte."
    >
      <div className={styles.kinds}>
        <section>
          <h3>Cookies necesarias</h3>
          <p>Permiten autenticarte, proteger el servicio y recordar esta elección.</p>
          <p className={styles.state}>Siempre activas</p>
        </section>
        <section>
          <h3>Analítica anónima</h3>
          <p>
            No enviamos nombre, correo, identificadores, rutas, dirección IP ni datos del navegador. Al retirar el
            consentimiento dejamos de registrar eventos futuros; los agregados anónimos anteriores se eliminan al
            cumplir un máximo de 13 meses.
          </p>
          <p className={styles.state}>
            Estado actual:{" "}
            {preference === "accepted" ? "aceptada" : preference === "rejected" ? "rechazada" : "sin decidir"}.
          </p>
        </section>
        <p>
          Consulta todos los detalles en la{" "}
          <TextLink href="/privacidad" onClick={onClose}>
            Política de Privacidad y Cookies
          </TextLink>
          .
        </p>
        {error && <FormError>{error}</FormError>}
      </div>

      <DialogActions equal>
        <Button variant="secondary" disabled={isPending} onClick={onReject}>
          Usar solo necesarias
        </Button>
        <Button variant="secondary" disabled={isPending} onClick={onAccept}>
          Permitir analítica
        </Button>
      </DialogActions>
    </Dialog>
  )
}
