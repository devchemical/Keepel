import type { UserId } from "./contracts"
import { hashPersonalToken, isPersonalTokenSecret } from "./personal-token-secret"
import type { PersonalTokenStore } from "./personal-token-store"

export const PERSONAL_TOKEN_AUTH_STATUS = {
  AUTHENTICATED: "authenticated",
  /** Unknown, expired, revoked or of an account that may not use tokens. Which one is not said. */
  UNAUTHENTICATED: "unauthenticated",
  RATE_LIMITED: "rate_limited",
} as const

export type PersonalTokenAuthentication =
  | { status: typeof PERSONAL_TOKEN_AUTH_STATUS.AUTHENTICATED; userId: UserId; canWrite: boolean }
  | { status: typeof PERSONAL_TOKEN_AUTH_STATUS.UNAUTHENTICATED }
  | { status: typeof PERSONAL_TOKEN_AUTH_STATUS.RATE_LIMITED }

interface PersonalTokenAuthenticatorDependencies {
  store: Pick<PersonalTokenStore, "find" | "markUsed">
  isAllowed(email: string): boolean
  isWithinLimit(tokenId: string): Promise<boolean>
}

/**
 * Reads the `Authorization` header of a request. It rejects when the database or the limit cannot answer: the caller
 * must refuse the request then. A caller that writes checks `canWrite` itself.
 */
export function createPersonalTokenAuthenticator({
  store,
  isAllowed,
  isWithinLimit,
}: PersonalTokenAuthenticatorDependencies) {
  return async function authenticatePersonalToken(authorization: string | null): Promise<PersonalTokenAuthentication> {
    const secret = authorization?.match(/^Bearer +(\S+)$/i)?.[1]
    if (!secret || !isPersonalTokenSecret(secret)) return { status: PERSONAL_TOKEN_AUTH_STATUS.UNAUTHENTICATED }

    const token = await store.find(hashPersonalToken(secret))
    if (!token || !isAllowed(token.email)) return { status: PERSONAL_TOKEN_AUTH_STATUS.UNAUTHENTICATED }
    if (!(await isWithinLimit(token.id))) return { status: PERSONAL_TOKEN_AUTH_STATUS.RATE_LIMITED }

    await store.markUsed(token.id)
    return {
      status: PERSONAL_TOKEN_AUTH_STATUS.AUTHENTICATED,
      userId: token.userId as UserId,
      canWrite: token.canWrite,
    }
  }
}
