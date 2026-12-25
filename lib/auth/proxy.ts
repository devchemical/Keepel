import { NextResponse, type NextRequest } from "next/server"
import { sanitizeInternalRedirect } from "@/lib/auth/redirects"

export interface AuthProxyAdapter {
  /** The verified session's user id, or null for anonymous; rejects when it cannot be verified. */
  getVerifiedSubject(): Promise<string | null>
  /** `Set-Cookie` headers produced while verifying (session refresh or clearing a stale cookie). */
  getSetCookieHeaders(): readonly string[]
}

export type AuthProxyAdapterFactory = (request: NextRequest) => AuthProxyAdapter

const PROTECTED_ROUTES = ["/vehicles", "/account"]

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))
}

function isGuestOnlyRoute(pathname: string): boolean {
  const isAuthRoute = pathname === "/auth" || pathname.startsWith("/auth/")

  // A reset link works for the account it was sent to, whoever is signed in where it is opened.
  return isAuthRoute && pathname !== "/auth/callback" && pathname !== "/auth/reset-password"
}

export function createAuthProxy(createAdapter: AuthProxyAdapterFactory) {
  return async function authProxy(request: NextRequest) {
    const adapter = createAdapter(request)
    let subject: string | null = null

    try {
      subject = await adapter.getVerifiedSubject()
    } catch {
      // Navigation fails closed when the provider cannot verify the request.
    }

    let response: NextResponse

    const isAuthenticated = typeof subject === "string" && subject.trim().length > 0

    if (isGuestOnlyRoute(request.nextUrl.pathname) && isAuthenticated) {
      const destination = sanitizeInternalRedirect(request.nextUrl.searchParams.get("redirect"))
      response = NextResponse.redirect(new URL(destination, request.nextUrl.origin))
    } else if (isProtectedRoute(request.nextUrl.pathname) && !isAuthenticated) {
      const returnDestination = sanitizeInternalRedirect(
        `${request.nextUrl.pathname}${request.nextUrl.search}${request.nextUrl.hash}`
      )
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = "/auth/login"
      loginUrl.search = ""
      loginUrl.hash = ""
      loginUrl.searchParams.set("redirect", returnDestination)
      response = NextResponse.redirect(loginUrl)
    } else {
      response = NextResponse.next({ request })
    }

    for (const header of adapter.getSetCookieHeaders()) response.headers.append("set-cookie", header)

    return response
  }
}
