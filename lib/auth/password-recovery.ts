import {
  AUTH_COMMAND_STATUS,
  AUTH_ERROR_CODE,
  AUTH_UNAVAILABLE_STAGE,
  type AuthCommandResult,
  type AuthErrorCode,
  type AuthUnavailableStage,
} from "@/lib/auth/contracts"
import { parseResetLinkInput, parseResetPasswordInput } from "@/lib/auth/password-recovery-validation"
import { createTemporarilyUnavailableError, type AuthUnavailableReporter } from "@/lib/auth/temporarily-unavailable"

export const PASSWORD_RESET_ERROR_CODE = {
  /** Unknown, expired or already used. Which one is not said. */
  INVALID_LINK: "invalid_link",
} as const

/** Success never says whether there is an account with that email. */
export type ResetLinkResult = AuthCommandResult

export type PasswordResetResult =
  | AuthCommandResult
  | {
      status: typeof AUTH_COMMAND_STATUS.ERROR
      error: { code: typeof PASSWORD_RESET_ERROR_CODE.INVALID_LINK }
    }

export interface PasswordRecoveryAuthAdapter {
  /** Resolves the same way whether or not the account exists. */
  sendResetLink(input: { email: string }): Promise<void>
  /** `false` when the link cannot be used. */
  resetPassword(input: { token: string; password: string }): Promise<boolean>
}

interface Dependencies<RateLimitInput> {
  authAdapter: PasswordRecoveryAuthAdapter
  rateLimitAdapter: { isAllowed(input: RateLimitInput): Promise<boolean> }
  reportUnavailable: AuthUnavailableReporter
}

const SUCCESS = { status: AUTH_COMMAND_STATUS.SUCCESS, data: undefined } as const

function failed<Code extends Exclude<AuthErrorCode, "temporarily_unavailable"> | "invalid_link">(code: Code) {
  return { status: AUTH_COMMAND_STATUS.ERROR, error: { code } } as const
}

function unavailable(stage: AuthUnavailableStage, reportUnavailable: AuthUnavailableReporter) {
  return {
    status: AUTH_COMMAND_STATUS.ERROR,
    error: createTemporarilyUnavailableError(stage, reportUnavailable),
  } as const
}

export function createResetLinkCommand({
  authAdapter,
  rateLimitAdapter,
  reportUnavailable,
}: Dependencies<{ email: string; clientIp: string }>) {
  return async function sendResetLink(input: { email: unknown; clientIp: string }): Promise<ResetLinkResult> {
    const parsed = parseResetLinkInput(input)
    if (!parsed.success) return failed(AUTH_ERROR_CODE.VALIDATION_FAILED)
    const { email } = parsed.data

    try {
      if (!(await rateLimitAdapter.isAllowed({ email, clientIp: input.clientIp })))
        return failed(AUTH_ERROR_CODE.RATE_LIMITED)
    } catch {
      return unavailable(AUTH_UNAVAILABLE_STAGE.RATE_LIMIT, reportUnavailable)
    }

    try {
      await authAdapter.sendResetLink({ email })
      return SUCCESS
    } catch {
      return unavailable(AUTH_UNAVAILABLE_STAGE.AUTH_PROVIDER, reportUnavailable)
    }
  }
}

export function createPasswordResetCommand({
  authAdapter,
  rateLimitAdapter,
  reportUnavailable,
}: Dependencies<{ clientIp: string }>) {
  return async function resetPassword(input: {
    token: unknown
    password: unknown
    confirmPassword: unknown
    clientIp: string
  }): Promise<PasswordResetResult> {
    const { token } = input
    if (typeof token !== "string" || !token) return failed(PASSWORD_RESET_ERROR_CODE.INVALID_LINK)
    const parsed = parseResetPasswordInput(input)
    if (!parsed.success) return failed(AUTH_ERROR_CODE.VALIDATION_FAILED)

    try {
      if (!(await rateLimitAdapter.isAllowed({ clientIp: input.clientIp }))) return failed(AUTH_ERROR_CODE.RATE_LIMITED)
    } catch {
      return unavailable(AUTH_UNAVAILABLE_STAGE.RATE_LIMIT, reportUnavailable)
    }

    try {
      return (await authAdapter.resetPassword({ token, password: parsed.data.password }))
        ? SUCCESS
        : failed(PASSWORD_RESET_ERROR_CODE.INVALID_LINK)
    } catch {
      return unavailable(AUTH_UNAVAILABLE_STAGE.AUTH_PROVIDER, reportUnavailable)
    }
  }
}
