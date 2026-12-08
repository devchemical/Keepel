import "server-only"

import type { NextRequest } from "next/server"
import { auth } from "./better-auth"
import type { AuthProxyAdapter } from "./proxy"

/** Verifies the session against the database on every navigation (ADR 0001, ADR 0005). */
export function createBetterAuthProxyAdapter(request: NextRequest): AuthProxyAdapter {
  let setCookies: string[] = []

  return {
    async getVerifiedSubject() {
      const { headers, response } = await auth.api.getSession({ headers: request.headers, returnHeaders: true })
      setCookies = headers.getSetCookie()
      return response?.user.id ?? null
    },
    getSetCookieHeaders() {
      return setCookies
    },
  }
}
