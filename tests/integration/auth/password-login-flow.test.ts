import bcrypt from "bcryptjs"
import { describe, expect, it, vi } from "bun:test"
import { runPasswordLoginFormAction } from "@/components/auth/password-login-form-action"
import { createBetterAuthPasswordLoginAdapter } from "@/lib/auth/better-auth-password-login-adapter"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE } from "@/lib/auth/contracts"
import { createPasswordLoginCommand } from "@/lib/auth/password-login"
import { createTestAuth } from "@/tests/support/test-auth"

async function verifiedAccount(email: string, password: string) {
  const harness = createTestAuth()
  await harness.auth.api.signUpEmail({ body: { email, password, name: "Ada Driver" } })
  for (const user of harness.store.user ?? []) user.emailVerified = true
  return harness
}

function loginWith(auth: ReturnType<typeof createTestAuth>["auth"]) {
  return createPasswordLoginCommand({
    authAdapter: createBetterAuthPasswordLoginAdapter((body) => auth.api.signInEmail({ body })),
    rateLimitAdapter: { isAllowed: async () => true },
    reportUnavailable: () => "auth-incident",
  })
}

function credentials(email: string, password: string, redirectTo: unknown = "/vehicles") {
  return { email, password, clientIp: "203.0.113.10", redirectTo }
}

describe("password login flow", () => {
  it("creates a server session and navigates without giving browser code session access", async () => {
    const { auth, store } = await verifiedAccount("driver@example.com", "secret-password")
    const login = loginWith(auth)
    const navigatedTo: string[] = []
    const formData = new FormData()
    formData.set("email", "driver@example.com")
    formData.set("password", "secret-password")
    formData.set("redirectTo", "https://evil.example/phishing")

    const forbiddenBrowserSessionAccess = new Proxy(
      {},
      {
        get() {
          throw new Error("browser session data must not be read or written")
        },
        ownKeys() {
          throw new Error("browser session data must not be enumerated")
        },
      }
    )
    vi.stubGlobal("window", forbiddenBrowserSessionAccess)
    vi.stubGlobal("document", forbiddenBrowserSessionAccess)
    vi.stubGlobal("localStorage", forbiddenBrowserSessionAccess)
    vi.stubGlobal("sessionStorage", forbiddenBrowserSessionAccess)

    try {
      const result = await runPasswordLoginFormAction(null, formData, {
        loginAction: async (_previousResult, submitted) =>
          login(
            credentials(String(submitted.get("email")), String(submitted.get("password")), submitted.get("redirectTo"))
          ),
        onAttempt() {},
        onError() {},
        onSuccess(destination) {
          navigatedTo.push(destination)
        },
      })

      expect(result).toEqual({ status: AUTH_COMMAND_STATUS.SUCCESS, data: { redirectTo: "/" } })
      expect(JSON.stringify(result)).not.toMatch(/token|session/i)
      expect(store.session).toHaveLength(1)
      expect(navigatedTo).toEqual(["/"])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it("reports invalid credentials without revealing whether the account exists", async () => {
    const { auth } = await verifiedAccount("driver@example.com", "secret-password")
    const login = loginWith(auth)

    expect(await login(credentials("driver@example.com", "wrong-password"))).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.INVALID_CREDENTIALS },
    })
    expect(await login(credentials("nobody@example.com", "wrong-password"))).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.INVALID_CREDENTIALS },
    })
  })

  it("keeps an account migrated from Supabase working with its bcrypt hash", async () => {
    const { auth, store } = await verifiedAccount("legacy@example.com", "placeholder-password")
    const credential = store.account?.find((account) => account.providerId === "credential")
    if (!credential) throw new Error("expected a credential account")
    credential.password = await bcrypt.hash("legacy-password", 10)

    expect(await loginWith(auth)(credentials("legacy@example.com", "legacy-password"))).toMatchObject({
      status: AUTH_COMMAND_STATUS.SUCCESS,
    })
    expect(await loginWith(auth)(credentials("legacy@example.com", "placeholder-password"))).toMatchObject({
      error: { code: AUTH_ERROR_CODE.INVALID_CREDENTIALS },
    })
  })

  it("does not sign in an unverified account", async () => {
    const { auth } = createTestAuth()
    await auth.api.signUpEmail({ body: { email: "new@example.com", password: "secret-password", name: "New" } })

    const result = await loginWith(auth)(credentials("new@example.com", "secret-password"))

    expect(result).toMatchObject({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.TEMPORARILY_UNAVAILABLE },
    })
  })
})
