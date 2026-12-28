import { describe, expect, it, vi } from "bun:test"
import type { CurrentUser, UserId } from "@/lib/auth/contracts"
import { createDataApi, DataApiUnavailableError } from "@/lib/data/data-api-client"
import { readCompletedForecast } from "@/lib/data/queries"
import { createDataApiHandler } from "@/lib/data/server/data-api-handler"

const ORIGIN = "https://keepel.test"
const USER: CurrentUser = { id: "00000000-0000-4000-8000-000000000051" as UserId, email: null, displayName: "Ana" }
const RECORD_ID = "00000000-0000-4000-8000-000000000100"

function handler(overrides: Partial<Parameters<typeof createDataApiHandler>[0]> = {}) {
  const run = vi.fn(async (_userId: string, _request: unknown): Promise<unknown> => ({ ok: true }))
  return {
    run,
    handle: createDataApiHandler({ getCurrentUser: async () => USER, run, getAppOrigin: () => ORIGIN, ...overrides }),
  }
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${ORIGIN}/api/data`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

const snapshot = { op: "snapshot", args: {} }

function respond(status: number, body: unknown) {
  return async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
}

describe("Data API handler", () => {
  it("runs a valid operation as the verified session account", async () => {
    const { handle, run } = handler()
    const response = await handle(post(snapshot))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ data: { ok: true } })
    expect(run).toHaveBeenCalledWith(USER.id, snapshot)
  })

  it("refuses cross-origin and non-JSON requests before reading the session", async () => {
    const getCurrentUser = vi.fn(async () => USER)
    const { handle, run } = handler({ getCurrentUser })
    expect((await handle(post(snapshot, { origin: "https://evil.test" }))).status).toBe(403)
    expect((await handle(post(snapshot, { "content-type": "text/plain" }))).status).toBe(415)
    expect(getCurrentUser).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })

  it("requires a session and never runs anonymously", async () => {
    const { handle, run } = handler({ getCurrentUser: async () => null })
    expect((await handle(post(snapshot))).status).toBe(401)
    expect(run).not.toHaveBeenCalled()
  })

  it("answers unknown when the session cannot be verified", async () => {
    const { handle, run } = handler({ getCurrentUser: async () => Promise.reject(new Error("db down")) })
    expect((await handle(post(snapshot))).status).toBe(503)
    expect(run).not.toHaveBeenCalled()
  })

  it("rejects malformed requests and client-supplied identities without running them", async () => {
    const { handle, run } = handler()
    for (const body of [
      "{",
      { op: "drop_table", args: {} },
      { op: "snapshot", args: { userId: USER.id } },
      { op: "history", args: { limit: 1000 } },
    ]) {
      const response = await handle(post(body))
      expect(response.status).toBe(422)
      expect(await response.json()).toEqual({ error: { code: "22023" } })
    }
    expect(run).not.toHaveBeenCalled()
  })

  it("reports only rollback-proving SQLSTATEs and hides every database message", async () => {
    const failing = (error: unknown) =>
      handler({ run: vi.fn(async () => Promise.reject(error)) }).handle(post(snapshot))
    const raised = await failing(Object.assign(new Error("secret detail"), { code: "P0001" }))
    expect(raised.status).toBe(422)
    expect(await raised.text()).not.toContain("secret")
    expect((await failing(Object.assign(new Error("x"), { code: "23514" }))).status).toBe(422)
    expect((await failing(Object.assign(new Error("x"), { code: "57014" }))).status).toBe(503)
    expect((await failing(new Error("connection reset"))).status).toBe(503)
  })
})

describe("Data API client", () => {
  it("returns data and rollback-proving errors", async () => {
    expect(await createDataApi(respond(200, { data: [1] })).call("snapshot", {})).toEqual({ data: [1], error: null })
    expect(await createDataApi(respond(422, { error: { code: "23505" } })).call("snapshot", {})).toEqual({
      data: null,
      error: { code: "23505" },
    })
  })

  it("treats every other outcome as unknown", async () => {
    for (const fetcher of [
      respond(401, { error: { code: "authentication_required" } }),
      respond(503, { error: { code: "unavailable" } }),
      respond(422, { error: { code: "XX000" } }),
      respond(200, { unexpected: true }),
    ]) {
      await expect(createDataApi(fetcher).call("snapshot", {})).rejects.toBeInstanceOf(DataApiUnavailableError)
    }
    await expect(
      createDataApi(async () => Promise.reject(new TypeError("offline"))).call("snapshot", {})
    ).rejects.toThrow("offline")
  })

  it("sends no account identity and reads the completed forecast", async () => {
    const fetcher = vi.fn(respond(200, { data: { type: "oil_change", scheduled_date: "2026-01-01" } }))
    await expect(readCompletedForecast(createDataApi(fetcher), RECORD_ID)).resolves.toEqual({
      type: "oil_change",
      scheduled_date: "2026-01-01",
    })
    const [path, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(path).toBe("/api/data")
    expect(JSON.parse(String(init.body))).toEqual({ op: "completed_forecast", args: { recordId: RECORD_ID } })
    expect(init.credentials).toBe("same-origin")
  })

  it("returns null when the record completed no forecast and throws on a refusal", async () => {
    await expect(readCompletedForecast(createDataApi(respond(200, { data: null })), RECORD_ID)).resolves.toBeNull()
    await expect(
      readCompletedForecast(createDataApi(respond(422, { error: { code: "42501" } })), RECORD_ID)
    ).rejects.toThrow()
  })
})
