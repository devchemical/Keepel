import { betterAuthErrorCode } from "./better-auth-errors"
import type { PasswordRecoveryAuthAdapter } from "./password-recovery"

interface BetterAuthPasswordRecovery {
  requestPasswordReset(input: { email: string }): Promise<unknown>
  resetPassword(input: { token: string; newPassword: string }): Promise<unknown>
}

/** The link is unknown, expired or used, or its account is gone. */
const UNUSABLE_LINK_CODES: readonly (string | null)[] = ["INVALID_TOKEN", "USER_NOT_FOUND"]

export function createBetterAuthPasswordRecoveryAdapter(api: BetterAuthPasswordRecovery): PasswordRecoveryAuthAdapter {
  return {
    async sendResetLink({ email }) {
      await api.requestPasswordReset({ email })
    },
    async resetPassword({ token, password }) {
      try {
        await api.resetPassword({ token, newPassword: password })
        return true
      } catch (error) {
        if (UNUSABLE_LINK_CODES.includes(betterAuthErrorCode(error))) return false
        throw error
      }
    },
  }
}
