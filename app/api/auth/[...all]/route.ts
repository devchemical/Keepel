import { toNextJsHandler } from "better-auth/next-js"
import { auth } from "@/lib/auth/better-auth"
import { isPublicAuthEndpoint } from "@/lib/auth/public-auth-endpoints"

const handler = toNextJsHandler(auth)

/**
 * Only browser redirects reach Better Auth over HTTP. Sign-in, sign-up and sign-out run in server
 * actions (rate limited, typed contracts), so their HTTP endpoints stay closed.
 */
export async function GET(request: Request) {
  return isPublicAuthEndpoint("GET", new URL(request.url).pathname) ? handler.GET(request) : notFound()
}

export async function POST(request: Request) {
  return isPublicAuthEndpoint("POST", new URL(request.url).pathname) ? handler.POST(request) : notFound()
}

function notFound() {
  return new Response(null, { status: 404 })
}
