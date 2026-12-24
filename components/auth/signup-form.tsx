"use client"

import { useActionState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { signupAction } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import { TextLink } from "@/components/ui/text-link"
import { useAuthProjectionInvalidation } from "@/contexts"
import { AuthField } from "./auth-field"
import { signupFieldErrors } from "./auth-form-errors"
import { SignupFeedback } from "./signup-feedback"
import { SIGN_UP_STATUS, type SignUpResult } from "@/lib/auth/contracts"
import { runSignupFormAction } from "./signup-form-action"
import styles from "./auth.module.css"

/** What the form needs after an attempt. The passwords are never kept. */
interface SignupAttempt {
  result: SignUpResult
  fullName: string
  email: string
  fieldErrors: ReturnType<typeof signupFieldErrors>
}

export function SignupForm() {
  const router = useRouter()
  const invalidateProjection = useAuthProjectionInvalidation()
  const formRef = useRef<HTMLFormElement>(null)
  const [attempt, formAction, isPending] = useActionState(
    async (previous: SignupAttempt | null, formData: FormData): Promise<SignupAttempt> => {
      const result = await runSignupFormAction(previous?.result ?? null, formData, {
        signupAction,
        onAuthenticated(destination) {
          invalidateProjection()
          router.replace(destination)
          router.refresh()
        },
        onConfirmationRequired(destination) {
          router.replace(destination)
        },
      })
      const error = result.status === SIGN_UP_STATUS.ERROR ? result.error : null
      return {
        result,
        fullName: String(formData.get("fullName") ?? ""),
        email: String(formData.get("email") ?? ""),
        fieldErrors: error ? signupFieldErrors(error.code, formData) : {},
      }
    },
    null
  )
  const error = attempt?.result.status === SIGN_UP_STATUS.ERROR ? attempt.result.error : null
  const fieldErrors = attempt?.fieldErrors ?? {}
  const fieldToFix =
    error &&
    ((["fullName", "email", "password", "confirmPassword"] as const).find((field) => fieldErrors[field]) ?? "password")

  // React resets the form after each attempt: name and email come back as default values, the
  // passwords have to be typed again.
  useEffect(() => {
    if (fieldToFix) formRef.current?.querySelector<HTMLInputElement>(`#${fieldToFix}`)?.focus()
  }, [attempt, fieldToFix])

  return (
    <form ref={formRef} action={formAction} aria-busy={isPending} noValidate>
      <div className={styles.form}>
        <AuthField
          name="fullName"
          label="Nombre completo"
          type="text"
          autoComplete="name"
          defaultValue={attempt?.fullName}
          disabled={isPending}
          error={fieldErrors.fullName}
        />
        <AuthField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="tu@email.com"
          defaultValue={attempt?.email}
          disabled={isPending}
          error={fieldErrors.email}
        />
        <AuthField
          name="password"
          label="Contraseña"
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

        {/* A field that says how to fix it needs no general message. */}
        <SignupFeedback error={Object.keys(fieldErrors).length > 0 ? null : error} />

        <p className={styles.fine}>
          Keepel está dirigido a personas mayores de 18 años. Antes de registrarte, consulta la{" "}
          <TextLink href="/privacidad">Política de Privacidad y Cookies</TextLink>.
        </p>
        <Button type="submit" pending={isPending}>
          {isPending ? "Creando cuenta…" : "Crear cuenta"}
        </Button>
      </div>
    </form>
  )
}
