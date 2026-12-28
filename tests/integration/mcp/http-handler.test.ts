import { describe, expect, it, vi } from "bun:test"
import type { UserId } from "@/lib/auth/contracts"
import type { PersonalTokenAuthentication } from "@/lib/auth/personal-token-authentication"
import type { DataApi } from "@/lib/data/data-api-client"
import { createMcpRequestHandler } from "@/lib/mcp/http-handler"
import { callTool, connectMcp } from "@/tests/support/mcp-client"

const ENDPOINT = "https://keepel.test/api/mcp"
const VEHICLE = "00000000-0000-4000-8000-000000000001"
const OPERATION = "00000000-0000-4000-8000-000000000002"
const WRITER: PersonalTokenAuthentication = { status: "authenticated", userId: "user-1" as UserId, canWrite: true }

function handler({
  authenticate = async (): Promise<PersonalTokenAuthentication> => WRITER,
  call = vi.fn(async () => ({ data: null, error: null })) as DataApi["call"],
} = {}) {
  const createApi = vi.fn(() => ({ call }))
  const handle = createMcpRequestHandler({
    authenticate,
    createApi,
    getAppOrigin: () => "https://keepel.test",
    getToday: () => "2026-12-25",
  })
  const fetch = ((input: string | URL | Request, init?: RequestInit) =>
    handle(new Request(input, init))) as typeof globalThis.fetch
  return { handle, createApi, fetch }
}

const post = (headers: Record<string, string> = {}, body = "{}") =>
  new Request(ENDPOINT, { method: "POST", headers: { "content-type": "application/json", ...headers }, body })

describe("who may talk to the MCP route", () => {
  it.each(["GET", "POST", "DELETE"])("asks for a token on %s", async (method) => {
    const { handle, createApi } = handler({ authenticate: async () => ({ status: "unauthenticated" }) })
    const response = await handle(new Request(ENDPOINT, { method }))

    expect(response.status).toBe(401)
    expect(response.headers.get("www-authenticate")).toMatch(/^Bearer/)
    expect(createApi).not.toHaveBeenCalled()
  })

  it("says when a token has used its limit", async () => {
    const response = await handler({ authenticate: async () => ({ status: "rate_limited" }) }).handle(post())

    expect(response.status).toBe(429)
    expect(response.headers.get("retry-after")).toBe("60")
  })

  it("refuses when the token cannot be checked, without saying why", async () => {
    const response = await handler({
      authenticate: async () => Promise.reject(new Error("raw-database-message")),
    }).handle(post())

    expect(response.status).toBe(503)
    expect(await response.text()).toBe('{"error":"unavailable"}')
  })

  it("refuses the pages of other sites before looking at the token", async () => {
    const authenticate = vi.fn(async () => WRITER)

    expect((await handler({ authenticate }).handle(post({ origin: "https://evil.test" }))).status).toBe(403)
    expect(authenticate).not.toHaveBeenCalled()
  })

  it("has no sessions to open or close, and bounds the size of a request", async () => {
    const { handle } = handler()

    expect((await handle(new Request(ENDPOINT))).status).toBe(405)
    expect((await handle(new Request(ENDPOINT, { method: "DELETE" }))).status).toBe(405)
    expect((await handle(post({}, `"${"x".repeat(1024 * 1024)}"`))).status).toBe(413)
  })
})

describe("a tool whose data cannot be reached", () => {
  const broken = (async () => Promise.reject(new Error("raw-database-message"))) as DataApi["call"]

  it("never repeats an internal error to the agent", async () => {
    const client = await connectMcp({ url: ENDPOINT, token: "x", fetch: handler({ call: broken }).fetch })
    const result = await callTool(client, "listar_vehiculos")

    expect(result.isError).toBe(true)
    expect(result.text).not.toContain("raw-database-message")
  })

  const maintenance = { vehicle_id: VEHICLE, service_date: "2026-12-24", services: [{ type: "battery" }] }
  const forecast = { vehicle_id: VEHICLE, type: "battery", scheduled_date: "2027-01-10" }
  it.each([
    ["registrar_mantenimiento", maintenance],
    ["programar_prevision", forecast],
    ["actualizar_kilometraje", { vehicle_id: VEHICLE, mileage: 1 }],
  ])("tells how to repeat %s without saving it twice", async (tool, args) => {
    const client = await connectMcp({ url: ENDPOINT, token: "x", fetch: handler({ call: broken }).fetch })
    const fresh = await callTool(client, tool, args)
    const repeated = await callTool(client, tool, { ...args, operation_id: OPERATION })

    expect(fresh.isError).toBe(true)
    expect(fresh.text).toMatch(/No se sabe si se ha guardado.*operation_id "[0-9a-f-]{36}"/)
    expect(repeated.text).toContain(`operation_id "${OPERATION}"`)
  })
})
