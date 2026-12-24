import type { APIRequestContext } from "@playwright/test"
import type { E2EReset } from "./e2e-database"

export const APP_URL = "http://localhost:3100"
export const CONTROLLED_SERVICES_URL = "http://127.0.0.1:54321"

export type ControlledRateLimitMode = "success" | "error"

/** Restores the known accounts, clears sessions and seeds the requested synthetic data. */
export async function resetControlledServices(
  request: APIRequestContext,
  options: E2EReset & { rateLimitMode?: ControlledRateLimitMode } = {}
) {
  const response = await request.post(`${CONTROLLED_SERVICES_URL}/__test__/reset`, { data: options })
  if (!response.ok()) throw new Error(`Controlled reset failed with ${response.status()}`)
}

export async function readStoredData(request: APIRequestContext) {
  return (await request.get(`${CONTROLLED_SERVICES_URL}/__test__/maintenance`)).json()
}

/** The token of the last reset link sent, or `null` when none was. */
export async function readResetToken(request: APIRequestContext): Promise<string | null> {
  return (await (await request.get(`${CONTROLLED_SERVICES_URL}/__test__/reset-token`)).json()).token
}
