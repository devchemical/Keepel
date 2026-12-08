import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE } from "./contracts"
import type { LogoutAuthAdapter, LogoutResult } from "./logout"

type SignOut = () => Promise<unknown>

export function mapBetterAuthLogoutResult(result: unknown): LogoutResult {
  return typeof result === "object" && result !== null && "success" in result && result.success === true
    ? { status: AUTH_COMMAND_STATUS.SUCCESS, data: null }
    : { status: AUTH_COMMAND_STATUS.ERROR, error: { code: AUTH_ERROR_CODE.PROVIDER_ERROR } }
}

/** Revokes this device's session row and clears its cookie (via `nextCookies`). */
export function createBetterAuthLogoutAdapter(signOut: SignOut): LogoutAuthAdapter {
  return {
    async signOut() {
      try {
        return mapBetterAuthLogoutResult(await signOut())
      } catch {
        return { status: AUTH_COMMAND_STATUS.ERROR, error: { code: AUTH_ERROR_CODE.PROVIDER_ERROR } }
      }
    },
  }
}
