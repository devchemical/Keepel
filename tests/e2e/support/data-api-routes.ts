import type { Page, Route } from "@playwright/test"
import type { DataApiOperation } from "@/lib/data/data-api-contract"

const DATA_API = "**/api/data"

/**
 * Intercepts one Data API operation; every other operation reaches the real server. Returns a
 * function that removes this interception only.
 */
export async function routeDataOperation(
  page: Page,
  op: DataApiOperation,
  handler: (route: Route, args: Record<string, unknown>) => Promise<void> | void
) {
  const listener = async (route: Route) => {
    const body = route.request().postDataJSON() as { op?: string; args?: Record<string, unknown> } | null
    if (body?.op !== op) return route.fallback()
    await handler(route, body.args ?? {})
  }
  await page.route(DATA_API, listener)
  return () => page.unroute(DATA_API, listener)
}

/** An unavailable server: proves nothing about the write. */
export const unavailable = { status: 503, json: { error: { code: "unavailable" } } }

/** A refusal that proves the transaction rolled back. */
export function rejected(code = "P0001") {
  return { status: 422, json: { error: { code } } }
}

/** The operation committed, but the browser never sees the response. */
export async function commitThenLoseResponse(route: Route) {
  await route.fetch()
  await route.fulfill(unavailable)
}

/**
 * Maintenance batches commit but their responses (and receipt lookups) are lost until `restore()`.
 * `attempts` lists the operation id of every batch request the browser sent.
 */
export async function loseMaintenanceResponses(page: Page) {
  let available = false
  const attempts: string[] = []
  await routeDataOperation(page, "create_maintenance_batch", async (route, args) => {
    attempts.push(String(args.p_operation_id))
    const response = await route.fetch()
    await (available ? route.fulfill({ response }) : route.fulfill(unavailable))
  })
  await routeDataOperation(page, "get_maintenance_batch_operation", async (route) => {
    await (available ? route.fallback() : route.fulfill(unavailable))
  })
  return {
    attempts,
    restore() {
      available = true
    },
  }
}
