import { FormError } from "@/components/ui/notice"
import { AUTH_ERROR_CODE } from "@/lib/auth/contracts"
import type { PasswordResetResult } from "@/lib/auth/password-recovery"
import { IncidentReference } from "./incident-reference"

type PasswordRecoveryError = Extract<PasswordResetResult, { status: "error" }>["error"]

interface PasswordRecoveryFeedbackProps {
  error: PasswordRecoveryError | null
  /** How long to wait after too many attempts. */
  rateLimited: string
}

export function PasswordRecoveryFeedback({ error, rateLimited }: PasswordRecoveryFeedbackProps) {
  if (!error) return null
  if (error.code === AUTH_ERROR_CODE.RATE_LIMITED) return <FormError>{rateLimited}</FormError>
  if (error.code === AUTH_ERROR_CODE.TEMPORARILY_UNAVAILABLE)
    return (
      <FormError>
        El servicio de acceso no está disponible en este momento. Inténtalo de nuevo en unos minutos.
        <IncidentReference reference={error.reference} />
      </FormError>
    )
  return <FormError>No se pudo completar. Inténtalo de nuevo.</FormError>
}
