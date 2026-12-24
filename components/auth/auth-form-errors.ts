import { AUTH_ERROR_CODE, type AuthErrorCode } from "@/lib/auth/contracts"
import { parsePasswordLoginCredentials } from "@/lib/auth/password-login-validation"
import { parseSignupInput } from "@/lib/auth/signup-validation"

const FIELD_MESSAGES = {
  fullName: "Escribe tu nombre.",
  email: "Escribe un email completo, como nombre@correo.com.",
  password: "Escribe una contraseña de al menos 6 caracteres.",
  confirmPassword: "Las contraseñas no coinciden.",
} as const

type SignupField = keyof typeof FIELD_MESSAGES
type LoginField = "email" | "password"

export type AuthFieldErrors<Field extends string> = Partial<Record<Field, string>>

function messagesFor<Field extends string>(
  issues: { path: (string | number)[] }[],
  messages: Record<Field, string>
): AuthFieldErrors<Field> {
  const errors: AuthFieldErrors<Field> = {}
  for (const { path } of issues) {
    const field = path[0] as Field
    if (field in messages) errors[field] = messages[field]
  }
  return errors
}

/** Which login fields to fix. Only a validation failure points at a field; other errors stay general. */
export function loginFieldErrors(code: AuthErrorCode, formData: FormData): AuthFieldErrors<LoginField> {
  if (code !== AUTH_ERROR_CODE.VALIDATION_FAILED) return {}
  const parsed = parsePasswordLoginCredentials({ email: formData.get("email"), password: formData.get("password") })
  return parsed.success
    ? {}
    : messagesFor(parsed.error.issues, { email: FIELD_MESSAGES.email, password: "Escribe tu contraseña." })
}

/** Which signup fields to fix. Only a validation failure points at a field; other errors stay general. */
export function signupFieldErrors(code: AuthErrorCode, formData: FormData): AuthFieldErrors<SignupField> {
  if (code !== AUTH_ERROR_CODE.VALIDATION_FAILED) return {}
  const parsed = parseSignupInput({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    fullName: formData.get("fullName"),
  })
  return parsed.success ? {} : messagesFor(parsed.error.issues, FIELD_MESSAGES)
}
