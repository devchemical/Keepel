import { NextRequest } from "next/server"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "bun:test"
import { createAuthCallbackHandler } from "@/app/auth/callback/route"
import { createGoogleOAuthHandler } from "@/app/auth/google/route"
import { GoogleSignInButton } from "@/components/auth/google-signin-button"
import { OAUTH_ERROR_CODE } from "@/lib/auth/contracts"
import { createBetterAuthGoogleOAuthAdapter } from "@/lib/auth/google-oauth-adapter"
import { isPublicAuthEndpoint } from "@/lib/auth/public-auth-endpoints"
import { createTestAuth, TEST_AUTH_ORIGIN } from "@/tests/support/test-auth"

const callbackWithSession = (hasSession: boolean) => async () => ({ hasSession: async () => hasSession })

describe("Google OAuth flow", () => {
  it("starts Google OAuth on the server with PKCE state and a sanitized callback destination", async () => {
    const { auth } = createTestAuth()
    let receivedCallback: string | null = null
    const handleGoogleOAuth = createGoogleOAuthHandler(
      async () =>
        createBetterAuthGoogleOAuthAdapter(async (body) => {
          receivedCallback = body.callbackURL
          return auth.api.signInSocial({ body })
        }),
      () => TEST_AUTH_ORIGIN
    )

    const response = await handleGoogleOAuth(
      new NextRequest(`${TEST_AUTH_ORIGIN}/auth/google?redirectTo=https%3A%2F%2Fevil.example%2Fphishing`)
    )

    const authorizationUrl = new URL(response.headers.get("location") ?? "")
    expect(authorizationUrl.origin).toBe("https://accounts.google.com")
    expect(authorizationUrl.searchParams.get("client_id")).toBe("test-google-client")
    expect(authorizationUrl.searchParams.get("redirect_uri")).toBe(`${TEST_AUTH_ORIGIN}/api/auth/callback/google`)
    expect(authorizationUrl.searchParams.get("code_challenge_method")).toBe("S256")
    expect(authorizationUrl.searchParams.get("state")).toEqual(expect.any(String))
    expect(receivedCallback).toBe<string>(`${TEST_AUTH_ORIGIN}/auth/callback?next=%2F`)
    expect(await response.text()).toBe("")
  })

  it("renders a server initiation link instead of a browser auth control", () => {
    const markup = renderToStaticMarkup(
      createElement(GoogleSignInButton, {
        redirectTo: "/vehicles/vehicle-1?tab=maintenance#record-42",
      })
    )

    expect(markup).toContain('href="/auth/google?redirectTo=%2Fvehicles%2Fvehicle-1%3Ftab%3Dmaintenance%23record-42"')
    expect(markup).not.toContain('type="button"')
  })

  it("rejects an authorization URL outside Google", async () => {
    const adapter = createBetterAuthGoogleOAuthAdapter(async () => ({
      url: "https://evil.example/o/oauth2/v2/auth?response_type=code&state=x",
      redirect: false,
    }))

    expect(await adapter.createAuthorizationUrl(`${TEST_AUTH_ORIGIN}/auth/callback`)).toEqual({
      started: false,
      errorCode: OAUTH_ERROR_CODE.PROVIDER_ERROR,
    })
  })

  it("confirms the server session before announcing the sign-in to other tabs", async () => {
    const handleCallback = createAuthCallbackHandler(
      callbackWithSession(true),
      async () => {},
      () => TEST_AUTH_ORIGIN
    )

    const response = await handleCallback(
      new NextRequest(`${TEST_AUTH_ORIGIN}/auth/callback?next=%2Fvehicles%3Ffilter%3Ddue`)
    )

    expect(response.headers.get("location")).toBe(`${TEST_AUTH_ORIGIN}/vehicles?filter=due&keepel-auth-invalidated=1`)
    expect(await response.text()).toBe("")
  })

  it.each([
    ["access_denied", OAUTH_ERROR_CODE.CANCELLED],
    ["state_mismatch", OAUTH_ERROR_CODE.PROVIDER_ERROR],
  ])("maps a provider error %s without trusting the session", async (error, expected) => {
    let checked = false
    const handleCallback = createAuthCallbackHandler(
      async () => ({
        async hasSession() {
          checked = true
          return true
        },
      }),
      async () => {},
      () => TEST_AUTH_ORIGIN
    )

    const response = await handleCallback(new NextRequest(`${TEST_AUTH_ORIGIN}/auth/callback?error=${error}&next=%2F`))

    expect(new URL(response.headers.get("location") ?? "").searchParams.get("error")).toBe(expected)
    expect(checked).toBe(false)
  })

  it("fails closed when the trusted application origin cannot be resolved", async () => {
    const handleGoogleOAuth = createGoogleOAuthHandler(
      async () => ({
        async createAuthorizationUrl() {
          throw new Error("must not be called")
        },
      }),
      () => {
        throw new Error("missing APP_BASE_URL")
      }
    )

    const response = await handleGoogleOAuth(new NextRequest("https://attacker.example/auth/google"))

    expect(response.status).toBe(500)
    expect(response.headers.get("location")).toBeNull()
  })

  it("uses the trusted application origin behind a reverse proxy", async () => {
    let callbackUrl = ""
    const handleGoogleOAuth = createGoogleOAuthHandler(
      async () => ({
        async createAuthorizationUrl(value) {
          callbackUrl = value
          return { started: true, authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth" }
        },
      }),
      () => "https://keepel.example"
    )

    await handleGoogleOAuth(new NextRequest("http://localhost:3000/auth/google?redirectTo=%2Fvehicles"))

    expect(callbackUrl).toBe("https://keepel.example/auth/callback?next=%2Fvehicles")
  })

  it("records analytics only after a confirmed session", async () => {
    const events: string[] = []
    const record = async () => {
      events.push("success")
    }

    await createAuthCallbackHandler(
      callbackWithSession(false),
      record,
      () => TEST_AUTH_ORIGIN
    )(new NextRequest(`${TEST_AUTH_ORIGIN}/auth/callback`))
    expect(events).toEqual([])
    await createAuthCallbackHandler(
      callbackWithSession(true),
      record,
      () => TEST_AUTH_ORIGIN
    )(new NextRequest(`${TEST_AUTH_ORIGIN}/auth/callback`))
    expect(events).toEqual(["success"])
  })

  it("exposes only browser redirect endpoints of the auth server over HTTP", () => {
    expect(isPublicAuthEndpoint("GET", "/api/auth/callback/google")).toBe(true)
    expect(isPublicAuthEndpoint("GET", "/api/auth/verify-email")).toBe(true)
    const closed: [string, string][] = [
      ["POST", "/api/auth/sign-in/email"],
      ["POST", "/api/auth/sign-up/email"],
      ["POST", "/api/auth/sign-in/social"],
      ["GET", "/api/auth/get-session"],
      ["GET", "/api/auth/list-sessions"],
      ["POST", "/api/auth/callback/google"],
      ["GET", "/api/auth/callback/github"],
    ]
    for (const [method, path] of closed) {
      expect(isPublicAuthEndpoint(method, path), `${method} ${path}`).toBe(false)
    }
  })
})
