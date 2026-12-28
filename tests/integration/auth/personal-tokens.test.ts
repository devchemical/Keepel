import { describe, expect, it, vi } from "bun:test"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE, type CurrentUser, type UserId } from "@/lib/auth/contracts"
import { isPersonalTokenAccount } from "@/lib/auth/personal-token-access"
import { createPersonalTokenAuthenticator, PERSONAL_TOKEN_AUTH_STATUS } from "@/lib/auth/personal-token-authentication"
import { createPersonalTokenCommands } from "@/lib/auth/personal-token-commands"
import { createPersonalTokenSecret, hashPersonalToken } from "@/lib/auth/personal-token-secret"
import { AuthenticationRequiredError } from "@/lib/auth/server-boundary"

const USER: CurrentUser = { id: "user-1" as UserId, email: "driver@example.com", displayName: "Ada" }
const TOKEN_ID = "00000000-0000-4000-8000-000000000001"
const SAVED = {
  id: TOKEN_ID,
  name: "Claude",
  canWrite: false,
  createdAt: "2026-12-24T10:00:00.000Z",
  expiresAt: "2027-01-23T10:00:00.000Z",
  lastUsedAt: null,
  expired: false,
}
const INPUT = { name: " Claude ", permission: "read", days: "30" }
const failure = <Code extends string>(code: Code) => ({ status: AUTH_COMMAND_STATUS.ERROR, error: { code } })
const broken = async () => Promise.reject(new Error("raw-database-message"))

describe("who may use personal tokens", () => {
  it("is nobody unless the server names the account", () => {
    expect(isPersonalTokenAccount(USER.email, undefined)).toBe(false)
    expect(isPersonalTokenAccount(USER.email, " , ")).toBe(false)
    expect(isPersonalTokenAccount(null, "driver@example.com")).toBe(false)
    expect(isPersonalTokenAccount("other@example.com", "driver@example.com")).toBe(false)
    expect(isPersonalTokenAccount(USER.email, "first@example.com, Driver@Example.com")).toBe(true)
  })
})

describe("the secret of a token", () => {
  it("is long, unique and recognisable", () => {
    const secrets = new Set(Array.from({ length: 50 }, createPersonalTokenSecret))

    expect(secrets.size).toBe(50)
    for (const secret of secrets) expect(secret).toMatch(/^keepel_pat_[\w-]{43}$/)
  })
})

function commands({ user = USER as CurrentUser | null, allowed = true, store = {} } = {}) {
  const defaults = {
    create: vi.fn(async (..._args: unknown[]) => SAVED as typeof SAVED | null),
    revoke: vi.fn(async (..._args: unknown[]) => {}),
  }
  const used = { ...defaults, ...store }
  return {
    ...createPersonalTokenCommands({
      requireCurrentUser: async () => {
        if (!user) throw new AuthenticationRequiredError()
        return user
      },
      isAllowed: () => allowed,
      store: used,
      reportUnavailable: () => "auth-incident",
    }),
    store: used,
  }
}

describe("creating a token", () => {
  it("gives the secret once and stores only its hash", async () => {
    const { createToken, store } = commands()

    const result = await createToken(INPUT)

    if (result.status !== AUTH_COMMAND_STATUS.SUCCESS) throw new Error("expected a token")
    expect(result.data.token).toEqual(SAVED)
    expect(store.create).toHaveBeenCalledExactlyOnceWith(
      USER.id,
      { name: "Claude", canWrite: false, days: 30 },
      hashPersonalToken(result.data.secret)
    )
  })

  it("only writes when asked for", async () => {
    const { createToken, store } = commands()
    await createToken({ ...INPUT, permission: "write" })

    expect(store.create.mock.calls[0]?.[1]).toMatchObject({ canWrite: true })
  })

  it.each([
    { ...INPUT, name: "  " },
    { ...INPUT, name: "a".repeat(61) },
    { ...INPUT, permission: "admin" },
    { ...INPUT, permission: undefined },
    { ...INPUT, days: "36500" },
    { ...INPUT, days: undefined },
    null,
  ])("rejects %j", async (input) => {
    const { createToken, store } = commands()

    expect(await createToken(input)).toEqual(failure(AUTH_ERROR_CODE.VALIDATION_FAILED))
    expect(store.create).not.toHaveBeenCalled()
  })

  it("says when the account has too many", async () => {
    const { createToken } = commands({ store: { create: vi.fn(async () => null) } })

    expect(await createToken(INPUT)).toEqual(failure(AUTH_ERROR_CODE.RATE_LIMITED))
  })
})

describe("both commands", () => {
  const run = {
    create: (test: ReturnType<typeof commands>) => test.createToken(INPUT),
    revoke: (test: ReturnType<typeof commands>) => test.revokeToken(TOKEN_ID),
  }

  it.each(["create", "revoke"] as const)("%s needs a session", async (name) => {
    const test = commands({ user: null })

    expect(await run[name](test)).toEqual(failure(AUTH_ERROR_CODE.SESSION_EXPIRED))
    expect(test.store[name]).not.toHaveBeenCalled()
  })

  it.each(["create", "revoke"] as const)("%s refuses other accounts", async (name) => {
    const test = commands({ allowed: false })

    expect(await run[name](test)).toEqual(failure(AUTH_ERROR_CODE.UNEXPECTED))
    expect(test.store[name]).not.toHaveBeenCalled()
  })

  it.each(["create", "revoke"] as const)("%s reports a fault without its message", async (name) => {
    expect(await run[name](commands({ store: { [name]: broken } }))).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.TEMPORARILY_UNAVAILABLE, reference: "auth-incident" },
    })
  })
})

describe("revoking a token", () => {
  it("only reaches the tokens of the account", async () => {
    const { revokeToken, store } = commands()

    expect(await revokeToken(TOKEN_ID)).toEqual({ status: AUTH_COMMAND_STATUS.SUCCESS, data: null })
    expect(store.revoke).toHaveBeenCalledExactlyOnceWith(USER.id, TOKEN_ID)
  })

  it("rejects what is not an id", async () => {
    const { revokeToken, store } = commands()

    expect(await revokeToken("1 OR true")).toEqual(failure(AUTH_ERROR_CODE.VALIDATION_FAILED))
    expect(store.revoke).not.toHaveBeenCalled()
  })
})

const SECRET = createPersonalTokenSecret()
const FOUND = { id: TOKEN_ID, userId: USER.id, email: "driver@example.com", canWrite: false }

function authenticator({ found = FOUND as typeof FOUND | null, allowed = true, withinLimit = true } = {}) {
  const store = { find: vi.fn(async (_hash: Buffer) => found), markUsed: vi.fn(async (_id: string) => {}) }
  const isWithinLimit = vi.fn(async (_id: string) => withinLimit)
  return {
    authenticate: createPersonalTokenAuthenticator({ store, isAllowed: () => allowed, isWithinLimit }),
    store,
    isWithinLimit,
  }
}

describe("authenticating a request with a token", () => {
  const DENIED = { status: PERSONAL_TOKEN_AUTH_STATUS.UNAUTHENTICATED }

  it.each(["Bearer", "bearer"])("resolves the account and its permission with the scheme %s", async (scheme) => {
    const { authenticate, store, isWithinLimit } = authenticator()

    expect(await authenticate(`${scheme} ${SECRET}`)).toEqual({
      status: PERSONAL_TOKEN_AUTH_STATUS.AUTHENTICATED,
      userId: USER.id,
      canWrite: false,
    })
    expect(store.find).toHaveBeenCalledExactlyOnceWith(hashPersonalToken(SECRET))
    expect(isWithinLimit).toHaveBeenCalledExactlyOnceWith(TOKEN_ID)
    expect(store.markUsed).toHaveBeenCalledExactlyOnceWith(TOKEN_ID)
  })

  it.each([null, "", SECRET, `Basic ${SECRET}`, "Bearer something-else", `Bearer ${SECRET}x`, `Bearer ${SECRET} x`])(
    "refuses the header %j without reading the database",
    async (header) => {
      const { authenticate, store } = authenticator()

      expect(await authenticate(header)).toEqual(DENIED)
      expect(store.find).not.toHaveBeenCalled()
    }
  )

  it("refuses an unknown token and an account no longer named", async () => {
    const unknown = authenticator({ found: null })
    const removed = authenticator({ allowed: false })

    expect(await unknown.authenticate(`Bearer ${SECRET}`)).toEqual(DENIED)
    expect(await removed.authenticate(`Bearer ${SECRET}`)).toEqual(DENIED)
    expect(removed.store.markUsed).not.toHaveBeenCalled()
  })

  it("stops a token that asks too much", async () => {
    const { authenticate, store } = authenticator({ withinLimit: false })

    expect(await authenticate(`Bearer ${SECRET}`)).toEqual({ status: PERSONAL_TOKEN_AUTH_STATUS.RATE_LIMITED })
    expect(store.markUsed).not.toHaveBeenCalled()
  })

  it("never lets a request in when the limit cannot be checked", async () => {
    const { store } = authenticator()
    const authenticate = createPersonalTokenAuthenticator({ store, isAllowed: () => true, isWithinLimit: broken })

    await expect(authenticate(`Bearer ${SECRET}`)).rejects.toThrow()
  })
})
