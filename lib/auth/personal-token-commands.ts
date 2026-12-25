import { z } from "zod"
import {
  AUTH_COMMAND_STATUS,
  AUTH_ERROR_CODE,
  AUTH_UNAVAILABLE_STAGE,
  type AuthCommandResult,
  type CurrentUser,
} from "./contracts"
import {
  PERSONAL_TOKEN_DAYS,
  PERSONAL_TOKEN_NAME_MAX,
  type CreatePersonalTokenResult,
  type RevokePersonalTokenResult,
} from "./personal-token"
import { createPersonalTokenSecret, hashPersonalToken } from "./personal-token-secret"
import type { PersonalTokenStore } from "./personal-token-store"
import { createPrivateAuthCommand } from "./private-command"
import { createTemporarilyUnavailableError, type AuthUnavailableReporter } from "./temporarily-unavailable"

const newTokenSchema = z.object({
  name: z.string().trim().min(1).max(PERSONAL_TOKEN_NAME_MAX),
  // No default: a form that loses the choice must not end in a token that writes.
  permission: z.enum(["read", "write"]),
  days: z.coerce.number().refine((days) => PERSONAL_TOKEN_DAYS.some((allowed) => allowed === days)),
})
const tokenIdSchema = z.string().uuid()

interface PersonalTokenDependencies {
  requireCurrentUser(): Promise<CurrentUser>
  isAllowed(email: string | null): boolean
  store: Pick<PersonalTokenStore, "create" | "revoke">
  reportUnavailable: AuthUnavailableReporter
}

const failed = (code: "validation_failed" | "rate_limited" | "unexpected") =>
  ({ status: AUTH_COMMAND_STATUS.ERROR, error: { code } }) as const

export function createPersonalTokenCommands({
  requireCurrentUser,
  isAllowed,
  store,
  reportUnavailable,
}: PersonalTokenDependencies) {
  function command<Data>(execute: (input: unknown, user: CurrentUser) => Promise<AuthCommandResult<Data>>) {
    return createPrivateAuthCommand<unknown, Data>({
      requireCurrentUser,
      async execute(input, user) {
        if (!isAllowed(user.email)) return failed(AUTH_ERROR_CODE.UNEXPECTED)
        try {
          return await execute(input, user)
        } catch {
          return {
            status: AUTH_COMMAND_STATUS.ERROR,
            error: createTemporarilyUnavailableError(AUTH_UNAVAILABLE_STAGE.ACTION, reportUnavailable),
          }
        }
      },
    })
  }

  return {
    createToken: command(async (input, user): Promise<CreatePersonalTokenResult> => {
      const parsed = newTokenSchema.safeParse(input)
      if (!parsed.success) return failed(AUTH_ERROR_CODE.VALIDATION_FAILED)
      const { name, permission, days } = parsed.data
      const secret = createPersonalTokenSecret()
      const token = await store.create(
        user.id,
        { name, canWrite: permission === "write", days },
        hashPersonalToken(secret)
      )
      return token
        ? { status: AUTH_COMMAND_STATUS.SUCCESS, data: { token, secret } }
        : failed(AUTH_ERROR_CODE.RATE_LIMITED)
    }),

    /** Succeeds too when the token is already gone. */
    revokeToken: command(async (input, user): Promise<RevokePersonalTokenResult> => {
      const parsed = tokenIdSchema.safeParse(input)
      if (!parsed.success) return failed(AUTH_ERROR_CODE.VALIDATION_FAILED)
      await store.revoke(user.id, parsed.data)
      return { status: AUTH_COMMAND_STATUS.SUCCESS, data: null }
    }),
  }
}
