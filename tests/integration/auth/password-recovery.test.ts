import { describe, expect, it, vi } from "bun:test"
import { createBetterAuthPasswordRecoveryAdapter } from "@/lib/auth/better-auth-password-recovery-adapter"
import { createBetterAuthPasswordLoginAdapter } from "@/lib/auth/better-auth-password-login-adapter"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE } from "@/lib/auth/contracts"
import {
  createPasswordResetCommand,
  createResetLinkCommand,
  PASSWORD_RESET_ERROR_CODE,
} from "@/lib/auth/password-recovery"
import { createTestAuth, TEST_AUTH_ORIGIN } from "@/tests/support/test-auth"

const EMAIL = "driver@example.com"
const OLD_PASSWORD = "secret-password"
const NEW_PASSWORD = "another-password"
const CLIENT_IP = "203.0.113.10"
const SUCCESS = { status: AUTH_COMMAND_STATUS.SUCCESS, data: undefined }
const failure = <Code extends string>(code: Code) => ({ status: AUTH_COMMAND_STATUS.ERROR, error: { code } })

async function recovery({ allowed = true } = {}) {
  const { auth, store, outbox } = createTestAuth()
  await auth.api.signUpEmail({ body: { email: EMAIL, password: OLD_PASSWORD, name: "Ada <Driver>" } })
  const user = store.user?.[0]
  if (!user) throw new Error("expected an account")
  user.emailVerified = true
  outbox.length = 0

  const dependencies = {
    authAdapter: createBetterAuthPasswordRecoveryAdapter({
      requestPasswordReset: (body) => auth.api.requestPasswordReset({ body }),
      resetPassword: (body) => auth.api.resetPassword({ body }),
    }),
    rateLimitAdapter: { isAllowed: vi.fn(async () => allowed) },
    reportUnavailable: () => "auth-incident",
  }
  const login = createBetterAuthPasswordLoginAdapter((body) => auth.api.signInEmail({ body }))
  const sendResetLink = createResetLinkCommand(dependencies)
  const token = async () => {
    await sendResetLink({ email: EMAIL, clientIp: CLIENT_IP })
    const link = outbox.at(-1)?.text.match(/https?:\/\/\S+/)?.[0]
    return new URL(link ?? "").searchParams.get("token")
  }
  return {
    ...dependencies,
    sendResetLink,
    resetPassword: createPasswordResetCommand(dependencies),
    canEnterWith: async (password: string) =>
      (await login.signInWithPassword({ email: EMAIL, password })).authenticated,
    token,
    store,
    outbox,
  }
}

const broken = async () => Promise.reject(new Error("down"))
const passwords = (password: string, confirmPassword = password) => ({ password, confirmPassword, clientIp: CLIENT_IP })

describe("asking for a reset link", () => {
  it("sends a link to Keepel's own page", async () => {
    const { sendResetLink, outbox } = await recovery()

    expect(await sendResetLink({ email: " Driver@Example.com ", clientIp: CLIENT_IP })).toEqual(SUCCESS)
    expect(outbox).toHaveLength(1)
    expect(outbox[0]?.to).toBe(EMAIL)
    expect(outbox[0]?.text).toContain(`${TEST_AUTH_ORIGIN}/auth/reset-password?token=`)
    expect(outbox[0]?.html).not.toContain("<Driver>")
  })

  it("answers an unknown email exactly the same and sends nothing", async () => {
    const { sendResetLink, outbox } = await recovery()

    expect(await sendResetLink({ email: "nobody@example.com", clientIp: CLIENT_IP })).toEqual(SUCCESS)
    expect(outbox).toHaveLength(0)
  })

  it("limits by the canonical email before asking the provider", async () => {
    const { sendResetLink, rateLimitAdapter, outbox } = await recovery({ allowed: false })

    expect(await sendResetLink({ email: " Driver@Example.com ", clientIp: CLIENT_IP })).toEqual(
      failure(AUTH_ERROR_CODE.RATE_LIMITED)
    )
    expect(rateLimitAdapter.isAllowed).toHaveBeenCalledExactlyOnceWith({ email: EMAIL, clientIp: CLIENT_IP })
    expect(outbox).toHaveLength(0)
  })

  it("rejects a malformed email before crossing server boundaries", async () => {
    const { sendResetLink, rateLimitAdapter } = await recovery()

    expect(await sendResetLink({ email: "driver", clientIp: CLIENT_IP })).toEqual(
      failure(AUTH_ERROR_CODE.VALIDATION_FAILED)
    )
    expect(rateLimitAdapter.isAllowed).not.toHaveBeenCalled()
  })

  it.each(["rate limit", "provider"])("reports a %s fault with an incident reference", async (fault) => {
    const { authAdapter, rateLimitAdapter } = await recovery()
    const sendResetLink = createResetLinkCommand({
      authAdapter: fault === "provider" ? { ...authAdapter, sendResetLink: broken } : authAdapter,
      rateLimitAdapter: fault === "provider" ? rateLimitAdapter : { isAllowed: broken },
      reportUnavailable: () => "auth-incident",
    })

    expect(await sendResetLink({ email: EMAIL, clientIp: CLIENT_IP })).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.TEMPORARILY_UNAVAILABLE, reference: "auth-incident" },
    })
  })
})

describe("choosing a new password", () => {
  it("changes the password and closes every session", async () => {
    const { resetPassword, canEnterWith, token, store } = await recovery()
    await canEnterWith(OLD_PASSWORD)
    expect(store.session).toHaveLength(1)

    expect(await resetPassword({ token: await token(), ...passwords(NEW_PASSWORD) })).toEqual(SUCCESS)

    expect(store.session).toHaveLength(0)
    expect(await canEnterWith(OLD_PASSWORD)).toBe(false)
    expect(await canEnterWith(NEW_PASSWORD)).toBe(true)
  })

  it("spends the link", async () => {
    const { resetPassword, canEnterWith, token } = await recovery()
    const link = await token()
    await resetPassword({ token: link, ...passwords(NEW_PASSWORD) })

    expect(await resetPassword({ token: link, ...passwords("a-third-password") })).toEqual(
      failure(PASSWORD_RESET_ERROR_CODE.INVALID_LINK)
    )
    expect(await canEnterWith(NEW_PASSWORD)).toBe(true)
  })

  it("rejects a link after an hour", async () => {
    const { resetPassword, canEnterWith, token } = await recovery()
    const link = await token()
    vi.useFakeTimers({ now: Date.now() + 61 * 60 * 1000, toFake: ["Date"] })
    try {
      expect(await resetPassword({ token: link, ...passwords(NEW_PASSWORD) })).toEqual(
        failure(PASSWORD_RESET_ERROR_CODE.INVALID_LINK)
      )
    } finally {
      vi.useRealTimers()
    }
    expect(await canEnterWith(OLD_PASSWORD)).toBe(true)
  })

  it.each([null, "", "not-a-token"])("rejects the link %j", async (link) => {
    const { resetPassword } = await recovery()

    expect(await resetPassword({ token: link, ...passwords(NEW_PASSWORD) })).toEqual(
      failure(PASSWORD_RESET_ERROR_CODE.INVALID_LINK)
    )
  })

  it.each([
    ["short", "short"],
    ["a".repeat(129), "a".repeat(129)],
    [NEW_PASSWORD, "different-password"],
  ])("keeps the link usable after passwords that cannot be saved", async (password, confirmPassword) => {
    const { resetPassword, rateLimitAdapter, token } = await recovery()
    const link = await token()
    rateLimitAdapter.isAllowed.mockClear()

    expect(await resetPassword({ token: link, ...passwords(password, confirmPassword) })).toEqual(
      failure(AUTH_ERROR_CODE.VALIDATION_FAILED)
    )
    expect(rateLimitAdapter.isAllowed).not.toHaveBeenCalled()
    expect(await resetPassword({ token: link, ...passwords(NEW_PASSWORD) })).toEqual(SUCCESS)
  })

  it("limits the attempts by origin", async () => {
    const { resetPassword, rateLimitAdapter } = await recovery({ allowed: false })

    expect(await resetPassword({ token: "any", ...passwords(NEW_PASSWORD) })).toEqual(
      failure(AUTH_ERROR_CODE.RATE_LIMITED)
    )
    expect(rateLimitAdapter.isAllowed).toHaveBeenCalledExactlyOnceWith({ clientIp: CLIENT_IP })
  })

  it("reports a provider fault with an incident reference", async () => {
    const { authAdapter, rateLimitAdapter } = await recovery()
    const resetPassword = createPasswordResetCommand({
      authAdapter: { ...authAdapter, resetPassword: broken },
      rateLimitAdapter,
      reportUnavailable: () => "auth-incident",
    })

    expect(await resetPassword({ token: "any", ...passwords(NEW_PASSWORD) })).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.TEMPORARILY_UNAVAILABLE, reference: "auth-incident" },
    })
  })
})
