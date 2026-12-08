import { NextResponse } from "next/server"
import type { CurrentUser } from "@/lib/auth/contracts"
import { CONFIRMED_REJECTION_CODE, dataApiRequestSchema, type DataApiRequest } from "@/lib/data/data-api-contract"

interface DataApiHandlerDependencies {
  getCurrentUser(): Promise<CurrentUser | null>
  /** Runs the operation in one transaction scoped to the verified account. */
  run(userId: string, request: DataApiRequest): Promise<unknown>
  getAppOrigin(requestUrl: string): string
}

function sqlState(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : null
}

const json = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

/**
 * Status contract for the browser: 200 carries data; 422 carries a SQLSTATE that proves rollback;
 * anything else (401, 403, 503) proves nothing about a write and the caller treats it as unknown.
 * Database messages never leave the server.
 */
export function createDataApiHandler({ getCurrentUser, run, getAppOrigin }: DataApiHandlerDependencies) {
  return async function handleDataApi(request: Request) {
    const origin = request.headers.get("origin")
    try {
      if (origin !== null && origin !== getAppOrigin(request.url)) return json({ error: { code: "forbidden" } }, 403)
    } catch {
      return json({ error: { code: "unavailable" } }, 503)
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      return json({ error: { code: "unsupported_media_type" } }, 415)
    }

    let user: CurrentUser | null
    try {
      user = await getCurrentUser()
    } catch {
      return json({ error: { code: "unavailable" } }, 503)
    }
    if (!user) return json({ error: { code: "authentication_required" } }, 401)

    const parsed = dataApiRequestSchema.safeParse(await request.json().catch(() => null))
    // Nothing ran, so an invalid request is a confirmed rejection (invalid_parameter_value).
    if (!parsed.success) return json({ error: { code: "22023" } }, 422)

    try {
      return json({ data: (await run(user.id, parsed.data)) ?? null }, 200)
    } catch (error) {
      const code = sqlState(error)
      return code && CONFIRMED_REJECTION_CODE.test(code)
        ? json({ error: { code } }, 422)
        : json({ error: { code: "unavailable" } }, 503)
    }
  }
}
