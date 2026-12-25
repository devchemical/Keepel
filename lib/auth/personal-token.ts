import type { AuthCommandResult } from "./contracts"

export const PERSONAL_TOKEN_DAYS = [30, 90, 365] as const
export const PERSONAL_TOKEN_LIMIT = 10
export const PERSONAL_TOKEN_NAME_MAX = 60

/** What a person sees of a token. The secret is not part of it. */
export interface PersonalToken {
  id: string
  name: string
  canWrite: boolean
  createdAt: string
  expiresAt: string
  lastUsedAt: string | null
  expired: boolean
}

/** `rate_limited` means that the account already has `PERSONAL_TOKEN_LIMIT` tokens. */
export type CreatePersonalTokenResult = AuthCommandResult<{ token: PersonalToken; secret: string }>
export type RevokePersonalTokenResult = AuthCommandResult<null>
