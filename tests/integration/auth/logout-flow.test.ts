import { describe, expect, it, vi } from "bun:test"
import { createBetterAuthLogoutAdapter } from "@/lib/auth/better-auth-logout-adapter"
import { mapBetterAuthSession } from "@/lib/auth/better-auth-session-adapter"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE } from "@/lib/auth/contracts"
import { createLogoutCommand } from "@/lib/auth/logout"
import { createAuthServerApi } from "@/lib/auth/server-boundary"
import { createControlledAuthServerAdapter } from "@/tests/support/controlled-auth-server-adapter"
import { cookieHeaderFrom, createTestAuth } from "@/tests/support/test-auth"

async function signedInDevice(harness: ReturnType<typeof createTestAuth>) {
  const { headers } = await harness.auth.api.signInEmail({
    body: { email: "driver@example.com", password: "secret-password" },
    returnHeaders: true,
  })
  return new Headers({ cookie: cookieHeaderFrom(headers) })
}

describe("logout flow", () => {
  it("revokes only this device's server session without accessing browser auth storage", async () => {
    const harness = createTestAuth()
    await harness.auth.api.signUpEmail({
      body: { email: "driver@example.com", password: "secret-password", name: "Ada" },
    })
    for (const user of harness.store.user ?? []) user.emailVerified = true
    const thisDevice = await signedInDevice(harness)
    const otherDevice = await signedInDevice(harness)
    const privateAuth = createAuthServerApi({
      getUser: async () => mapBetterAuthSession(await harness.auth.api.getSession({ headers: thisDevice })),
    })
    const logout = createLogoutCommand({
      requireCurrentUser: privateAuth.requireCurrentUser,
      authAdapter: createBetterAuthLogoutAdapter(() => harness.auth.api.signOut({ headers: thisDevice })),
    })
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
      const result = await logout()

      expect(result).toEqual({ status: AUTH_COMMAND_STATUS.SUCCESS, data: null })
      expect(JSON.stringify(result)).not.toMatch(/token|session/i)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(await harness.auth.api.getSession({ headers: thisDevice })).toBeNull()
    expect(await harness.auth.api.getSession({ headers: otherDevice })).not.toBeNull()
  })

  it("returns session expired without contacting logout when the private user is missing", async () => {
    const privateAuth = createAuthServerApi(createControlledAuthServerAdapter(null))
    const signOut = vi.fn(async () => ({ success: true }))
    const logout = createLogoutCommand({
      requireCurrentUser: privateAuth.requireCurrentUser,
      authAdapter: createBetterAuthLogoutAdapter(signOut),
    })

    const result = await logout()

    expect(signOut).not.toHaveBeenCalled()
    expect(result).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.SESSION_EXPIRED },
    })
  })

  it("reports a provider failure instead of claiming the session ended", async () => {
    const adapter = createBetterAuthLogoutAdapter(async () => Promise.reject(new Error("db down")))

    expect(await adapter.signOut()).toEqual({
      status: AUTH_COMMAND_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.PROVIDER_ERROR },
    })
  })
})
