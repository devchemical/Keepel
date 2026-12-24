"use client"

import { useActionState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { resetPasswordAction } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import { useAuthProjectionInvalidation } from "@/contexts"
import { AUTH_COMMAND_STATUS } from "@/lib/auth/contracts"
import { PASSWORD_RESET_ERROR_CODE } from "@/lib/auth/password-recovery"
import { AuthField } from "./auth-field"
import { resetPasswordFieldErrors } from "./auth-form-errors"
import { PasswordRecoveryFeedback } from "./password-recovery-feedback"
import styles from "./auth.module.css"

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const invalidateProjection = useAuthProjectionInvalidation()
  const formRef = useRef<HTMLFormElement>(null)
  const [attempt, formAction, isPending] = useActionState(async (_previous: unknown, formData: FormData) => {
    const result = await resetPasswordAction(formData)
    if (result.status === AUTH_COMMAND_STATUS.SUCCESS) {
      // Every session of the account is closed, perhaps the one of this browser too.
      invalidateProjection()
      router.replace("/auth/login?password=changed")
      return null
    }
    if (result.error.code === PASSWORD_RESET_ERROR_CODE.INVALID_LINK) {
      router.replace("/auth/reset-password")
      return null
    }
    return { error: result.error, fieldErrors: resetPasswordFieldErrors(result.error.code, formData) }
  }, null)
  const fieldErrors = attempt?.fieldErrors ?? {}
  const fieldToFix = attempt && (fieldErrors.confirmPassword && !fieldErrors.password ? "confirmPassword" : "password")

  // React resets the form after each attempt: both passwords have to be typed again.
  useEffect(() => {
    if (fieldToFix) formRef.current?.querySelector<HTMLInputElement>(`#${fieldToFix}`)?.focus()
  }, [attempt, fieldToFix])

  return (
    <form ref={formRef} action={formAction} aria-busy={isPending} noValidate>
      <input type="hidden" name="token" value={token} />
      <div className={styles.form}>
        <AuthField
          name="password"
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          placeholder="Mínimo 6 caracteres"
          disabled={isPending}
          error={fieldErrors.password}
        />
        <AuthField
          name="confirmPassword"
          label="Repite la contraseña"
          type="password"
          autoComplete="new-password"
          disabled={isPending}
          error={fieldErrors.confirmPassword}
        />
        <PasswordRecoveryFeedback
          error={attempt && Object.keys(fieldErrors).length === 0 ? attempt.error : null}
          rateLimited="Demasiados intentos. Espera un minuto antes de volver a intentarlo."
        />
        <Button type="submit" pending={isPending}>
          {isPending ? "Guardando…" : "Guardar contraseña"}
        </Button>
      </div>
    </form>
  )
}
