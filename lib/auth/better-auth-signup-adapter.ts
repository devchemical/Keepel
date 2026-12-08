import { AUTH_ERROR_CODE, SIGN_UP_STATUS, type SignUpResult } from "./contracts"
import { betterAuthErrorCode } from "./better-auth-errors"
import { projectCurrentUser } from "./server-boundary"
import type { SignupAuthAdapter } from "./signup"

type SignUpEmail = (input: { email: string; password: string; name: string; callbackURL: string }) => Promise<unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Better Auth answers an existing email with the same generic, token-less response as a new
 * unverified account, so the outcome never reveals whether an account exists.
 */
export function mapBetterAuthSignupResult(result: unknown): SignUpResult {
  if (!isRecord(result) || !isRecord(result.user) || typeof result.user.id !== "string") {
    return { status: SIGN_UP_STATUS.ERROR, error: { code: AUTH_ERROR_CODE.PROVIDER_ERROR } }
  }
  if (typeof result.token !== "string" || !result.token) return { status: SIGN_UP_STATUS.CONFIRMATION_REQUIRED }
  return {
    status: SIGN_UP_STATUS.AUTHENTICATED,
    user: projectCurrentUser({
      id: result.user.id,
      email: typeof result.user.email === "string" ? result.user.email : null,
      userMetadata: typeof result.user.name === "string" ? { name: result.user.name } : null,
    }),
  }
}

export function createBetterAuthSignupAdapter(signUpEmail: SignUpEmail): SignupAuthAdapter {
  return {
    async signUp({ email, password, fullName, emailRedirectTo }) {
      let result: unknown
      try {
        result = await signUpEmail({ email, password, name: fullName, callbackURL: emailRedirectTo })
      } catch (error) {
        if (betterAuthErrorCode(error) === null) throw error
        return { status: SIGN_UP_STATUS.ERROR, error: { code: AUTH_ERROR_CODE.PROVIDER_ERROR } }
      }
      return mapBetterAuthSignupResult(result)
    },
  }
}
