import { describe, expect, it, vi } from "bun:test"
import { runSignupFormAction } from "@/components/auth/signup-form-action"
import { createBetterAuthSignupAdapter } from "@/lib/auth/better-auth-signup-adapter"
import { AUTH_ERROR_CODE, SIGN_UP_STATUS } from "@/lib/auth/contracts"
import { createSignupCommand } from "@/lib/auth/signup"
import { cookieHeaderFrom, createTestAuth, TEST_AUTH_ORIGIN } from "@/tests/support/test-auth"

const CALLBACK = `${TEST_AUTH_ORIGIN}/auth/callback?next=%2Fvehicles`

function signupWith(auth: ReturnType<typeof createTestAuth>["auth"]) {
  return createSignupCommand({
    authAdapter: createBetterAuthSignupAdapter((body) => auth.api.signUpEmail({ body })),
    rateLimitAdapter: { isAllowed: async () => ({ allowed: true }) },
    reportUnavailable: () => "auth-incident",
  })
}

function input(email: string) {
  return {
    email,
    password: "secret-password",
    confirmPassword: "secret-password",
    fullName: "Ada Driver",
    clientIp: "203.0.113.10",
    emailRedirectTo: CALLBACK,
  }
}

describe("signup flow", () => {
  it("requires email confirmation and navigates without exposing a session to browser code", async () => {
    const { auth, outbox } = createTestAuth()
    const signup = signupWith(auth)
    const navigatedTo: string[] = []
    const formData = new FormData()
    formData.set("fullName", "Ada Driver")
    formData.set("email", "driver@example.com")
    formData.set("password", "secret-password")
    formData.set("confirmPassword", "secret-password")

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
      const result = await runSignupFormAction(null, formData, {
        signupAction: async (_previousResult, submitted) => signup(input(String(submitted.get("email")))),
        onAuthenticated(destination) {
          navigatedTo.push(destination)
        },
        onConfirmationRequired(destination) {
          navigatedTo.push(destination)
        },
      })

      expect(result).toEqual({ status: SIGN_UP_STATUS.CONFIRMATION_REQUIRED })
      expect(JSON.stringify(result)).not.toMatch(/token|session/i)
      expect(navigatedTo).toEqual(["/auth/signup-success"])
    } finally {
      vi.unstubAllGlobals()
    }
    expect(outbox).toHaveLength(1)
    expect(outbox[0]?.to).toBe("driver@example.com")
  })

  it("answers an existing email exactly like a new account and sends no second message", async () => {
    const { auth, outbox, store } = createTestAuth()
    const signup = signupWith(auth)

    expect(await signup(input("driver@example.com"))).toEqual({ status: SIGN_UP_STATUS.CONFIRMATION_REQUIRED })
    expect(await signup(input("driver@example.com"))).toEqual({ status: SIGN_UP_STATUS.CONFIRMATION_REQUIRED })
    expect(store.user).toHaveLength(1)
    expect(outbox).toHaveLength(1)
  })

  it("verifies the email through the link, signs in and returns to the shared callback", async () => {
    const { auth, outbox, store } = createTestAuth()
    await signupWith(auth)(input("driver@example.com"))
    const link = outbox[0]?.text.match(/https?:\/\/\S+/)?.[0]
    if (!link) throw new Error("expected a verification link")

    const response = await auth.handler(new Request(link))

    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe(CALLBACK)
    expect(store.user?.[0]?.emailVerified).toBe(true)
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieHeaderFrom(response.headers) }) })
    expect(session?.user.email).toBe("driver@example.com")
  })

  it("keeps invalid form input on the client-facing form seam", async () => {
    const formData = new FormData()
    formData.set("fullName", "Ada Driver")
    formData.set("email", "driver@example.com")
    formData.set("password", "secret-password")
    formData.set("confirmPassword", "different-password")
    const result = await runSignupFormAction(null, formData, {
      async signupAction() {
        throw new Error("server action should not run")
      },
      onAuthenticated() {},
      onConfirmationRequired() {},
    })

    expect(result).toEqual({
      status: SIGN_UP_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.VALIDATION_FAILED },
    })
  })
})
