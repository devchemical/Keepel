import { NextRequest } from "next/server"
import { describe, expect, it } from "bun:test"
import { AUTH_ERROR_CODE } from "@/lib/auth/contracts"
import { createAuthProxy } from "@/lib/auth/proxy"
import { createAuthServerApi } from "@/lib/auth/server-boundary"
import { createControlledAuthServerAdapter } from "@/tests/support/controlled-auth-server-adapter"

function createControlledAuthProxy(subject: string | null | Error, setCookies: string[] = []) {
  return createAuthProxy(() => ({
    async getVerifiedSubject() {
      if (subject instanceof Error) throw subject
      return subject
    },
    getSetCookieHeaders() {
      return setCookies
    },
  }))
}

describe("authentication proxy", () => {
  it("allows an authenticated protected request and forwards refreshed session cookies", async () => {
    const proxy = createControlledAuthProxy("user-1", [
      "keepel.session_token=refreshed; Path=/; HttpOnly; SameSite=Lax",
    ])

    const response = await proxy(new NextRequest("https://keepel.test/vehicles/vehicle-1?tab=maintenance"))

    expect(response.status).toBe(200)
    expect(response.headers.get("location")).toBeNull()
    expect(response.headers.getSetCookie()).toEqual(["keepel.session_token=refreshed; Path=/; HttpOnly; SameSite=Lax"])
  })

  it("redirects an anonymous protected request to login with a sanitized return destination", async () => {
    const proxy = createControlledAuthProxy(null, ["keepel.session_token=; Max-Age=0; Path=/"])

    const response = await proxy(new NextRequest("https://keepel.test/vehicles/vehicle-1?tab=maintenance"))
    const location = new URL(response.headers.get("location") ?? "")

    expect(response.status).toBe(307)
    expect(location.origin).toBe("https://keepel.test")
    expect(location.pathname).toBe("/auth/login")
    expect(location.searchParams.get("redirect")).toBe("/vehicles/vehicle-1?tab=maintenance")
    expect(response.headers.getSetCookie()).toEqual(["keepel.session_token=; Max-Age=0; Path=/"])
  })

  it("protects the account pages", async () => {
    const response = await createControlledAuthProxy(null)(new NextRequest("https://keepel.test/account/tokens"))
    const location = new URL(response.headers.get("location") ?? "")

    expect(location.pathname).toBe("/auth/login")
    expect(location.searchParams.get("redirect")).toBe("/account/tokens")
  })

  it("fails closed when the session cannot be verified", async () => {
    const response = await createControlledAuthProxy(new Error("database unavailable"))(
      new NextRequest("https://keepel.test/vehicles")
    )

    expect(response.status).toBe(307)
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/auth/login")
  })

  it.each([
    ["/auth/login?redirect=%2Fvehicles%3Ffilter%3Ddue", "/vehicles?filter=due"],
    ["/auth/login?redirect=https%3A%2F%2Fevil.example", "/"],
  ])("redirects an authenticated guest-only request to a sanitized destination", async (path, expectedPath) => {
    const response = await createControlledAuthProxy("user-1")(new NextRequest(`https://keepel.test${path}`))
    const location = new URL(response.headers.get("location") ?? "")

    expect(response.status).toBe(307)
    expect(`${location.pathname}${location.search}`).toBe(expectedPath)
  })

  it("lets the auth callback through for a signed-in user", async () => {
    const response = await createControlledAuthProxy("user-1")(
      new NextRequest("https://keepel.test/auth/callback?next=%2F")
    )

    expect(response.status).toBe(200)
  })

  it("lets a reset link through for a signed-in user", async () => {
    const response = await createControlledAuthProxy("user-1")(
      new NextRequest("https://keepel.test/auth/reset-password?token=t")
    )

    expect(response.status).toBe(200)
  })

  it("allows a guest-only request with no session", async () => {
    const response = await createControlledAuthProxy(null)(new NextRequest("https://keepel.test/auth/login"))

    expect(response.status).toBe(200)
    expect(response.headers.get("location")).toBeNull()
  })

  it("requires a fresh user lookup for private operations even after navigation passed", async () => {
    const proxy = createControlledAuthProxy("revoked-user")
    const privateAuth = createAuthServerApi(createControlledAuthServerAdapter(null))

    const navigationResponse = await proxy(new NextRequest("https://keepel.test/vehicles"))

    expect(navigationResponse.status).toBe(200)
    await expect(privateAuth.requireCurrentUser()).rejects.toMatchObject({
      code: AUTH_ERROR_CODE.AUTHENTICATION_REQUIRED,
    })
  })
})
