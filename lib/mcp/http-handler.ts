import { createMcpHandler } from "@modelcontextprotocol/server"
import { PERSONAL_TOKEN_AUTH_STATUS, type PersonalTokenAuthentication } from "@/lib/auth/personal-token-authentication"
import type { DataApi } from "@/lib/data/data-api-client"
import { createKeepelMcpServer } from "./server"

/** Far above the largest maintenance batch. */
const MAX_BODY_BYTES = 1024 * 1024

interface McpRequestHandlerDependencies {
  authenticate(authorization: string | null): Promise<PersonalTokenAuthentication>
  /** The Data API of one verified account. */
  createApi(userId: string): DataApi
  getAppOrigin(requestUrl: string): string
  getToday(): string
}

const refuse = (status: number, error: string, headers: Record<string, string> = {}) =>
  Response.json({ error }, { status, headers: { "cache-control": "no-store", ...headers } })

/** Every request authenticates again, so a revoked token stops working at once. */
export function createMcpRequestHandler({
  authenticate,
  createApi,
  getAppOrigin,
  getToday,
}: McpRequestHandlerDependencies) {
  return async function handleMcp(request: Request): Promise<Response> {
    let authentication: PersonalTokenAuthentication
    try {
      // Agents send no origin. A page of another site has no business here (MCP asks to check it).
      const origin = request.headers.get("origin")
      if (origin !== null && origin !== getAppOrigin(request.url)) return refuse(403, "forbidden")
      authentication = await authenticate(request.headers.get("authorization"))
    } catch {
      return refuse(503, "unavailable")
    }
    if (authentication.status === PERSONAL_TOKEN_AUTH_STATUS.RATE_LIMITED)
      return refuse(429, "rate_limited", { "retry-after": "60" })
    if (authentication.status !== PERSONAL_TOKEN_AUTH_STATUS.AUTHENTICATED)
      return refuse(401, "unauthorized", { "www-authenticate": 'Bearer realm="keepel"' })

    const { userId, canWrite } = authentication
    const handler = createMcpHandler(
      () => createKeepelMcpServer({ userId, canWrite, api: createApi(userId), today: getToday() }),
      { legacy: "stateless", maxRequestBodySize: MAX_BODY_BYTES, maxSubscriptions: 0 }
    )
    return handler.fetch(request)
  }
}
