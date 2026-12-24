"use client"

import { useActionState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { sendResetLinkAction } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import { AUTH_COMMAND_STATUS } from "@/lib/auth/contracts"
import { AuthField } from "./auth-field"
import { resetLinkFieldErrors } from "./auth-form-errors"
import { PasswordRecoveryFeedback } from "./password-recovery-feedback"
import styles from "./auth.module.css"

export function ResetLinkForm() {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [attempt, formAction, isPending] = useActionState(async (_previous: unknown, formData: FormData) => {
    const result = await sendResetLinkAction(formData)
    if (result.status === AUTH_COMMAND_STATUS.SUCCESS) {
      router.push("/auth/forgot-password/sent")
      return null
    }
    return {
      error: result.error,
      email: String(formData.get("email") ?? ""),
      fieldError: resetLinkFieldErrors(result.error.code, formData).email,
    }
  }, null)

  useEffect(() => {
    if (attempt) formRef.current?.querySelector<HTMLInputElement>("#email")?.focus()
  }, [attempt])

  return (
    <form ref={formRef} action={formAction} aria-busy={isPending}>
      <div className={styles.form}>
        <AuthField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="tu@email.com"
          defaultValue={attempt?.email}
          disabled={isPending}
          error={attempt?.fieldError}
        />
        {/* A field that says how to fix it needs no general message. */}
        <PasswordRecoveryFeedback
          error={attempt && !attempt.fieldError ? attempt.error : null}
          rateLimited="Has pedido demasiados enlaces. Espera una hora antes de pedir otro."
        />
        <Button type="submit" pending={isPending}>
          {isPending ? "Enviando…" : "Enviar enlace"}
        </Button>
      </div>
    </form>
  )
}
