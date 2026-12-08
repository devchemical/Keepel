import { AUTH_ERROR_CODE } from "./contracts"
import { betterAuthErrorCode } from "./better-auth-errors"
import type { PasswordLoginAdapterResult, PasswordLoginAuthAdapter } from "./password-login"

type SignInEmail = (credentials: { email: string; password: string }) => Promise<unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export function mapBetterAuthPasswordLoginResult(result: unknown): PasswordLoginAdapterResult {
  return isRecord(result) && isRecord(result.user) && typeof result.token === "string" && result.token
    ? { authenticated: true }
    : { authenticated: false, errorCode: AUTH_ERROR_CODE.PROVIDER_ERROR }
}

export function mapBetterAuthPasswordLoginError(error: unknown): PasswordLoginAdapterResult {
  // Any other refusal (for example an unverified email) keeps the established provider outcome.
  return {
    authenticated: false,
    errorCode:
      betterAuthErrorCode(error) === "INVALID_EMAIL_OR_PASSWORD"
        ? AUTH_ERROR_CODE.INVALID_CREDENTIALS
        : AUTH_ERROR_CODE.PROVIDER_ERROR,
  }
}

/** The session cookie is written by Better Auth's `nextCookies` plugin inside the server action. */
export function createBetterAuthPasswordLoginAdapter(signInEmail: SignInEmail): PasswordLoginAuthAdapter {
  return {
    async signInWithPassword(credentials) {
      let result: unknown
      try {
        result = await signInEmail(credentials)
      } catch (error) {
        if (betterAuthErrorCode(error) === null) throw error
        return mapBetterAuthPasswordLoginError(error)
      }
      return mapBetterAuthPasswordLoginResult(result)
    },
  }
}
