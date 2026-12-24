"use client"

import { useActionState, useEffect, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useAuthProjectionInvalidation } from "@/contexts"
import { AuthField } from "./auth-field"
import { loginFieldErrors } from "./auth-form-errors"
import { GoogleSignInButton } from "./google-signin-button"
import { PasswordLoginFeedback } from "./password-login-feedback"
import { runPasswordLoginFormAction } from "./password-login-form-action"
import { loginAction } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE } from "@/lib/auth/contracts"
import type { PasswordLoginResult } from "@/lib/auth/password-login"

interface PasswordLoginFormProps {
  redirectTo: string
}

/** What the form needs after an attempt. The password is never kept. */
interface LoginAttempt {
  result: PasswordLoginResult
  email: string
  fieldErrors: ReturnType<typeof loginFieldErrors>
}

export function PasswordLoginForm({ redirectTo }: PasswordLoginFormProps) {
  const router = useRouter()
  const invalidateProjection = useAuthProjectionInvalidation()
  const formRef = useRef<HTMLFormElement>(null)
  const [attempt, formAction, isPending] = useActionState(
    async (previous: LoginAttempt | null, formData: FormData): Promise<LoginAttempt> => {
      const result = await runPasswordLoginFormAction(previous?.result ?? null, formData, {
        loginAction,
        onAttempt() {},
        onError() {},
        onSuccess(destination) {
          invalidateProjection()
          router.replace(destination)
          router.refresh()
        },
      })
      const error = result.status === AUTH_COMMAND_STATUS.ERROR ? result.error : null
      return {
        result,
        email: String(formData.get("email") ?? ""),
        fieldErrors: error ? loginFieldErrors(error.code, formData) : {},
      }
    },
    null
  )
  const error = attempt?.result.status === AUTH_COMMAND_STATUS.ERROR ? attempt.result.error : null
  const fieldErrors = attempt?.fieldErrors ?? {}
  const fieldToFix = error && (fieldErrors.email ? "email" : "password")

  // React resets the form after each attempt: the email comes back as its default value, the
  // password has to be typed again.
  useEffect(() => {
    if (fieldToFix) formRef.current?.querySelector<HTMLInputElement>(`#${fieldToFix}`)?.focus()
  }, [attempt, fieldToFix])

  return (
    <form ref={formRef} action={formAction} aria-busy={isPending}>
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <div className="flex flex-col gap-4">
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
          autoComplete="current-password"
          disabled={isPending}
          invalid={error?.code === AUTH_ERROR_CODE.INVALID_CREDENTIALS}
          error={fieldErrors.password}
        />

        {/* A field that says how to fix it needs no general message. */}
        <PasswordLoginFeedback error={Object.keys(fieldErrors).length > 0 ? null : error} />

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Iniciando sesión..." : "Iniciar Sesión"}
        </Button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="border-border w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background text-muted-foreground px-2">O continúa con</span>
          </div>
        </div>

        <GoogleSignInButton redirectTo={redirectTo} className="w-full" />
      </div>
      <div className="text-muted-foreground mt-4 text-center text-sm">
        ¿No tienes una cuenta?{" "}
        <Link href="/auth/signup" className="text-primary hover:text-primary/80 underline underline-offset-4">
          Regístrate
        </Link>
      </div>
    </form>
  )
}
