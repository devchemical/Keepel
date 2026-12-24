import { z } from "zod"

const RESET_LINK_INPUT_SCHEMA = z.object({ email: z.string().trim().toLowerCase().email() })

// The same limits as Better Auth's, so a password it would refuse is explained in the form.
const RESET_PASSWORD_INPUT_SCHEMA = z
  .object({
    password: z.string().min(6).max(128),
    confirmPassword: z.string(),
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ["confirmPassword"],
  })

export function parseResetLinkInput(input: { email: unknown }) {
  return RESET_LINK_INPUT_SCHEMA.safeParse(input)
}

export function parseResetPasswordInput(input: { password: unknown; confirmPassword: unknown }) {
  return RESET_PASSWORD_INPUT_SCHEMA.safeParse(input)
}
