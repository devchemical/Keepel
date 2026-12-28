import { describe, expect, it } from "bun:test"
import {
  createBetterAuthPasswordLoginAdapter,
  mapBetterAuthPasswordLoginResult,
} from "@/lib/auth/better-auth-password-login-adapter"
import { mapBetterAuthSession } from "@/lib/auth/better-auth-session-adapter"
import { createBetterAuthSignupAdapter, mapBetterAuthSignupResult } from "@/lib/auth/better-auth-signup-adapter"
import { AUTH_ERROR_CODE, SIGN_UP_STATUS } from "@/lib/auth/contracts"
import { AuthenticationProviderError } from "@/lib/auth/server-boundary"

const apiError = (code: string) => Object.assign(new Error(code), { status: "UNAUTHORIZED", body: { code } })

describe("Better Auth session adapter", () => {
  it("treats a missing session as anonymous", () => {
    expect(mapBetterAuthSession(null)).toBeNull()
  })

  it("projects only the user's id, email and name", () => {
    expect(
      mapBetterAuthSession({
        session: { token: "secret-session-token" },
        user: { id: "user-1", email: "a@example.com", name: "Ada", image: null },
      })
    ).toEqual({ id: "user-1", email: "a@example.com", userMetadata: { name: "Ada" } })
  })

  it("fails on a malformed provider response", () => {
    expect(() => mapBetterAuthSession({ user: { email: "a@example.com" } })).toThrow(AuthenticationProviderError)
  })
})

describe("Better Auth password login adapter", () => {
  it("requires a created session", () => {
    expect(mapBetterAuthPasswordLoginResult({ token: "t", user: { id: "u" } })).toEqual({ authenticated: true })
    expect(mapBetterAuthPasswordLoginResult({ token: null, user: { id: "u" } })).toEqual({
      authenticated: false,
      errorCode: AUTH_ERROR_CODE.PROVIDER_ERROR,
    })
  })

  it("maps refusals without leaking provider text and rethrows faults", async () => {
    const credentials = { email: "a@example.com", password: "x" }
    await expect(
      createBetterAuthPasswordLoginAdapter(async () =>
        Promise.reject(apiError("INVALID_EMAIL_OR_PASSWORD"))
      ).signInWithPassword(credentials)
    ).resolves.toEqual({ authenticated: false, errorCode: AUTH_ERROR_CODE.INVALID_CREDENTIALS })
    await expect(
      createBetterAuthPasswordLoginAdapter(async () =>
        Promise.reject(apiError("EMAIL_NOT_VERIFIED"))
      ).signInWithPassword(credentials)
    ).resolves.toEqual({ authenticated: false, errorCode: AUTH_ERROR_CODE.PROVIDER_ERROR })
    await expect(
      createBetterAuthPasswordLoginAdapter(async () => Promise.reject(new Error("db down"))).signInWithPassword(
        credentials
      )
    ).rejects.toThrow("db down")
  })
})

describe("Better Auth signup adapter", () => {
  it("requires confirmation unless a session was created", () => {
    expect(mapBetterAuthSignupResult({ token: null, user: { id: "u", email: "a@example.com", name: "Ada" } })).toEqual({
      status: SIGN_UP_STATUS.CONFIRMATION_REQUIRED,
    })
    expect(
      mapBetterAuthSignupResult({ token: "t", user: { id: "u", email: "a@example.com", name: "Ada" } })
    ).toEqual<unknown>({
      status: SIGN_UP_STATUS.AUTHENTICATED,
      user: { id: "u", email: "a@example.com", displayName: "Ada" },
    })
    expect(mapBetterAuthSignupResult({})).toEqual({
      status: SIGN_UP_STATUS.ERROR,
      error: { code: AUTH_ERROR_CODE.PROVIDER_ERROR },
    })
  })

  it("sends the full name and the verification callback", async () => {
    let received: unknown
    await createBetterAuthSignupAdapter(async (input) => {
      received = input
      return { token: null, user: { id: "u" } }
    }).signUp({ email: "a@example.com", password: "secret", fullName: "Ada", emailRedirectTo: "https://k.example/cb" })

    expect(received).toEqual({
      email: "a@example.com",
      password: "secret",
      name: "Ada",
      callbackURL: "https://k.example/cb",
    })
  })
})
