/* eslint-disable no-console -- Controlled E2E service reports startup and request failures. */

import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { Pool } from "pg"
import { CONTROLLED_SERVICES_URL, type ControlledRateLimitMode } from "./controlled-services-config"
import { E2E_OWNER_URL, prepareE2EDatabase, readE2EData, resetE2EData, type E2EReset } from "./e2e-database"

/**
 * Local stand-ins for the external services the app calls (Upstash and OpenPanel), plus test-only
 * seeding of the real e2e database. Authentication and data go through the real app and Postgres.
 */
const controlledServicesUrl = new URL(CONTROLLED_SERVICES_URL)
const HOST = controlledServicesUrl.hostname
const PORT = Number(controlledServicesUrl.port)

const analyticsEvents: unknown[] = []
let rateLimitMode: ControlledRateLimitMode = "success"
let database: Pool

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" })
  response.end(status === 204 ? undefined : JSON.stringify(body))
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  if (chunks.length === 0) {
    return null
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"))
}

function handleRedis(body: unknown) {
  if (!Array.isArray(body)) {
    return { result: 1 }
  }

  const command = String(body[0] ?? "").toLowerCase()
  return command === "evalsha" || command === "eval" ? { result: [100, 100] } : { result: 1 }
}

async function handleRequest(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? "/", `http://${HOST}:${PORT}`)

  if (request.method === "GET" && url.pathname === "/health") {
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === "POST" && url.pathname === "/__test__/reset") {
    const body = ((await readJson(request)) ?? {}) as E2EReset & { rateLimitMode?: unknown }
    await resetE2EData(database, body)
    analyticsEvents.length = 0
    rateLimitMode = body.rateLimitMode === "error" ? "error" : "success"
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === "GET" && url.pathname === "/__test__/maintenance") {
    sendJson(response, 200, await readE2EData(database))
    return
  }

  // The link travels by email, which no controlled service receives.
  if (request.method === "GET" && url.pathname === "/__test__/reset-token") {
    const { rows } = await database.query<{ identifier: string }>(
      `SELECT identifier FROM auth."verification" WHERE identifier LIKE 'reset-password:%' ORDER BY "createdAt" DESC LIMIT 1`
    )
    sendJson(response, 200, { token: rows[0]?.identifier.slice("reset-password:".length) ?? null })
    return
  }

  if (request.method === "GET" && url.pathname === "/__test__/analytics") {
    sendJson(response, 200, { events: analyticsEvents })
    return
  }

  if (request.method === "POST" && url.pathname === "/track") {
    const clientId = request.headers["openpanel-client-id"]
    const clientSecret = request.headers["openpanel-client-secret"]

    if (clientId !== "e2e-openpanel-writer" || clientSecret !== "e2e-openpanel-secret") {
      sendJson(response, 401, { message: "Invalid OpenPanel credentials" })
      return
    }

    analyticsEvents.push(await readJson(request))
    sendJson(response, 202, { accepted: true })
    return
  }

  if (request.method === "POST" && url.pathname === "/pipeline") {
    if (rateLimitMode === "error") {
      sendJson(response, 503, { message: "Controlled Redis failure" })
      return
    }

    const commands = await readJson(request)
    const results = Array.isArray(commands) ? commands.map(handleRedis) : []
    sendJson(response, 200, results)
    return
  }

  if (request.method === "POST" && url.pathname === "/") {
    if (rateLimitMode === "error") {
      sendJson(response, 503, { message: "Controlled Redis failure" })
      return
    }

    sendJson(response, 200, handleRedis(await readJson(request)))
    return
  }

  sendJson(response, 404, { message: "Not found" })
}

const server = createServer((request, response) => {
  void handleRequest(request, response).catch((error) => {
    console.error(error)
    sendJson(response, 500, { message: "Controlled service failure" })
  })
})

async function start() {
  await prepareE2EDatabase()
  database = new Pool({ connectionString: E2E_OWNER_URL, max: 4 })
  await resetE2EData(database, {})
  server.listen(PORT, HOST, () => {
    console.log(`Controlled services listening on http://${HOST}:${PORT}`)
  })
}

start().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})

function shutdown() {
  server.close(() => {
    void database.end().finally(() => process.exit(0))
  })
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)
