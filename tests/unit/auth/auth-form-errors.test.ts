import { describe, expect, it } from "bun:test"
import {
  loginFieldErrors,
  resetLinkFieldErrors,
  resetPasswordFieldErrors,
  signupFieldErrors,
} from "@/components/auth/auth-form-errors"
import { AUTH_ERROR_CODE } from "@/lib/auth/contracts"

function form(fields: Record<string, string>) {
  const formData = new FormData()
  for (const [name, value] of Object.entries(fields)) formData.set(name, value)
  return formData
}

const signup = {
  fullName: "Ada Driver",
  email: "ada@keepel.test",
  password: "correct-horse",
  confirmPassword: "correct-horse",
}

describe("auth form field errors", () => {
  it("points at each invalid login field", () => {
    expect(loginFieldErrors(AUTH_ERROR_CODE.VALIDATION_FAILED, form({ email: "ada@local", password: "" }))).toEqual({
      email: "Escribe un email completo, como nombre@correo.com.",
      password: "Escribe tu contraseña.",
    })
  })

  it.each([
    ["fullName", { fullName: " " }],
    ["email", { email: "ada" }],
    ["password", { password: "short", confirmPassword: "short" }],
    ["confirmPassword", { confirmPassword: "another-horse" }],
  ])("points only at the invalid signup field %s", (field, change) => {
    const errors = signupFieldErrors(AUTH_ERROR_CODE.VALIDATION_FAILED, form({ ...signup, ...change }))
    expect(Object.keys(errors)).toEqual([field])
  })

  it("points at each invalid field of the password recovery", () => {
    const code = AUTH_ERROR_CODE.VALIDATION_FAILED
    expect(resetLinkFieldErrors(code, form({ email: "ada" }))).toEqual({
      email: "Escribe un email completo, como nombre@correo.com.",
    })
    expect(resetPasswordFieldErrors(code, form({ password: "short", confirmPassword: "short" }))).toEqual({
      password: "Escribe una contraseña de entre 6 y 128 caracteres.",
    })
    expect(
      resetPasswordFieldErrors(code, form({ password: "correct-horse", confirmPassword: "another-horse" }))
    ).toEqual({ confirmPassword: "Las contraseñas no coinciden." })
    expect(resetPasswordFieldErrors(AUTH_ERROR_CODE.RATE_LIMITED, form({ password: "" }))).toEqual({})
  })

  it("never says which credential was wrong", () => {
    const formData = form({ email: "ada", password: "" })
    expect(loginFieldErrors(AUTH_ERROR_CODE.INVALID_CREDENTIALS, formData)).toEqual({})
    expect(signupFieldErrors(AUTH_ERROR_CODE.PROVIDER_ERROR, formData)).toEqual({})
  })
})
