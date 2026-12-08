import { AuthenticationProviderError, type AuthServerAdapterUser } from "./server-boundary"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Maps Better Auth's `getSession` result; a missing session is anonymous, a malformed one is a fault. */
export function mapBetterAuthSession(session: unknown): AuthServerAdapterUser | null {
  if (session === null || session === undefined) return null
  if (!isRecord(session) || !isRecord(session.user) || typeof session.user.id !== "string") {
    throw new AuthenticationProviderError()
  }
  const { id, email, name } = session.user
  return {
    id,
    email: typeof email === "string" ? email : null,
    userMetadata: typeof name === "string" ? { name } : null,
  }
}
