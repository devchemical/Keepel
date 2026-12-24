import { betterAuth } from "better-auth"
import { memoryAdapter } from "better-auth/adapters/memory"
import { createKeepelAuthOptions } from "@/lib/auth/better-auth-options"
import type { OutgoingEmail } from "@/lib/email/mailer"

export const TEST_AUTH_ORIGIN = "https://keepel.example"

/** A real Better Auth instance with Keepel's policy over an in-memory store. */
export function createTestAuth() {
  const store: Record<string, Record<string, unknown>[]> = { user: [], session: [], account: [], verification: [] }
  const outbox: OutgoingEmail[] = []
  const auth = betterAuth(
    createKeepelAuthOptions({
      database: memoryAdapter(store),
      baseURL: TEST_AUTH_ORIGIN,
      secret: "test-only-better-auth-secret-with-enough-entropy",
      sendEmail: async (message) => {
        outbox.push(message)
      },
      sendEmailLater: (message) => {
        outbox.push(message)
      },
      google: { clientId: "test-google-client", clientSecret: "test-google-secret" },
      production: false,
    })
  )
  return { auth, store, outbox }
}

/** The cookie header a browser would send back after a response that set cookies. */
export function cookieHeaderFrom(headers: Headers) {
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}
