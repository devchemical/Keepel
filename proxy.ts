import { createAuthProxy } from "@/lib/auth/proxy"
import { createBetterAuthProxyAdapter } from "@/lib/auth/better-auth-proxy-adapter"

export const proxy = createAuthProxy(createBetterAuthProxyAdapter)

export const config = {
  // API routes authenticate themselves; the proxy only guards page navigation.
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}
