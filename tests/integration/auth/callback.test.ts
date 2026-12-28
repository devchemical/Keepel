import { NextRequest } from "next/server"
import { describe, expect, it } from "bun:test"
import { createAuthCallbackHandler } from "@/app/auth/callback/route"
import { AUTH_INVALIDATION_SEARCH_PARAM } from "@/lib/auth/auth-invalidation"

describe("auth callback", () => {
  it("preserves a safe internal return destination", async () => {
    const adapter = { hasSession: async () => true }
    const handleCallback = createAuthCallbackHandler(async () => adapter)
    const destination = "/vehicles/vehicle-1/maintenance?status=due#record-42"
    const request = new NextRequest(`https://keepel.example/auth/callback?next=${encodeURIComponent(destination)}`)

    const response = await handleCallback(request)
    const redirect = new URL(response.headers.get("location") ?? "")

    expect(redirect.origin).toBe("https://keepel.example")
    expect(redirect.pathname).toBe("/vehicles/vehicle-1/maintenance")
    expect(redirect.searchParams.get("status")).toBe("due")
    expect(redirect.searchParams.get(AUTH_INVALIDATION_SEARCH_PARAM)).toBe("1")
    expect(redirect.hash).toBe("#record-42")
  })

  it("uses the application root when the return destination is external", async () => {
    const adapter = { hasSession: async () => true }
    const handleCallback = createAuthCallbackHandler(async () => adapter)
    const request = new NextRequest("https://keepel.example/auth/callback?next=https%3A%2F%2Fevil.example%2Fphishing")

    const response = await handleCallback(request)
    const redirect = new URL(response.headers.get("location") ?? "")

    expect(redirect.origin).toBe("https://keepel.example")
    expect(redirect.pathname).toBe("/")
    expect(Array.from(redirect.searchParams)).toEqual([[AUTH_INVALIDATION_SEARCH_PARAM, "1"]])
  })

  it("maps provider cancellation to a stable browser-visible error", async () => {
    const handleCallback = createAuthCallbackHandler(async () => {
      throw new Error("the callback exchange must not run after provider cancellation")
    })
    const request = new NextRequest(
      "https://keepel.example/auth/callback?error=access_denied&error_description=Sensitive+provider+details"
    )

    const response = await handleCallback(request)

    expect(response.headers.get("location")).toBe("https://keepel.example/auth/error?error=oauth_cancelled")
    expect(response.headers.get("location")).not.toMatch(/access_denied|Sensitive|provider.details/i)
  })

  it("maps a callback without a confirmed session to a stable browser-visible error", async () => {
    const handleCallback = createAuthCallbackHandler(async () => ({ hasSession: async () => false }))
    const request = new NextRequest(
      "https://keepel.example/auth/callback?error_description=Sensitive%20provider%20details"
    )

    const response = await handleCallback(request)

    expect(response.headers.get("location")).toBe("https://keepel.example/auth/error?error=provider_error")
    expect(response.headers.get("location")).not.toMatch(/Sensitive|provider.details/i)
  })
})
