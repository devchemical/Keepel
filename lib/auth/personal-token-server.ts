import "server-only"

import { getAuthPool } from "@/lib/db/pool"
import { personalTokenRateLimiter } from "@/lib/ratelimit"
import { createRateLimitIdentifier } from "@/lib/security/rate-limit-identifier"
import { isPersonalTokenAccount } from "./personal-token-access"
import { createPersonalTokenAuthenticator } from "./personal-token-authentication"
import { createPersonalTokenStore } from "./personal-token-store"

export const personalTokenStore = createPersonalTokenStore(getAuthPool())

export const authenticatePersonalToken = createPersonalTokenAuthenticator({
  store: personalTokenStore,
  isAllowed: (email) => isPersonalTokenAccount(email),
  async isWithinLimit(tokenId) {
    return (await personalTokenRateLimiter.limit(createRateLimitIdentifier("personal-token", tokenId))).success
  },
})
