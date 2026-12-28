import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { createPersonalTokenAuthenticator } from "../../lib/auth/personal-token-authentication"
import { createPersonalTokenSecret, hashPersonalToken } from "../../lib/auth/personal-token-secret"
import { createPersonalTokenStore, type PersonalTokenStore } from "../../lib/auth/personal-token-store"
import { runDataOperation } from "../../lib/data/server/data-operations"
import { createServerDataApi } from "../../lib/data/server/server-data-api"
import { withUserTransaction } from "../../lib/db/user-transaction"
import { createMcpRequestHandler } from "../../lib/mcp/http-handler"
import { callTool, connectMcp, type McpEra } from "../support/mcp-client"
import { createAccount, createTestDatabase, type TestAccount, type TestDatabase } from "./support"

const ENDPOINT = "http://keepel.test/api/mcp"
const TODAY = "2026-12-25"

let database: TestDatabase
let store: PersonalTokenStore
let alice: TestAccount
let bob: TestAccount
let car: string
let today = TODAY

beforeAll(async () => {
  database = await createTestDatabase()
  store = createPersonalTokenStore(database.app)
}, 60_000)
beforeEach(async () => {
  today = TODAY
  alice = await createAccount(database, "alice")
  bob = await createAccount(database, "bob")
  car = await addVehicle(alice)
})
afterAll(() => database?.close())

async function addVehicle(account: TestAccount, mileage = 90_000) {
  const { rows } = await database.owner.query(
    `INSERT INTO public.vehicles (user_id, make, model, year, mileage, color, license_plate, vin)
     VALUES ($1, 'Seat', 'León', 2019, $2, 'Rojo', '1234-SECRETPLATE', 'SECRETVIN') RETURNING id`,
    [account.id, mileage]
  )
  return rows[0].id as string
}

async function addForecast(vehicleId: string, values: { date?: string; mileage?: number; type?: string }) {
  const { rows } = await database.owner.query(
    `INSERT INTO public.scheduled_services (vehicle_id, user_id, type, scheduled_date, scheduled_mileage)
     SELECT id, user_id, $2, $3, $4 FROM public.vehicles WHERE id = $1 RETURNING id`,
    [vehicleId, values.type ?? "oil_change", values.date ?? null, values.mileage ?? null]
  )
  return rows[0].id as string
}

async function count(table: "maintenance_records" | "scheduled_services") {
  const { rows } = await database.owner.query(`SELECT count(*)::int AS n FROM public.${table} WHERE user_id = $1`, [
    alice.id,
  ])
  return rows[0].n as number
}

async function connect(account: TestAccount, { canWrite = true, era = "modern" as McpEra } = {}) {
  const token = createPersonalTokenSecret()
  const saved = await store.create(account.id, { name: "Claude", canWrite, days: 30 }, hashPersonalToken(token))
  if (!saved) throw new Error("expected a token")
  const handle = createMcpRequestHandler({
    authenticate: createPersonalTokenAuthenticator({
      store,
      isAllowed: () => true,
      isWithinLimit: async () => true,
    }),
    createApi: (userId) =>
      createServerDataApi((request) =>
        withUserTransaction(database.app, userId, (db) => runDataOperation(db, request))
      ),
    getAppOrigin: () => "http://keepel.test",
    getToday: () => today,
  })
  const client = await connectMcp({
    url: ENDPOINT,
    token,
    era,
    fetch: ((input: string | URL | Request, init?: RequestInit) => handle(new Request(input, init))) as typeof fetch,
  })
  return { client, call: (name: string, args?: Record<string, unknown>) => callTool(client, name, args), saved }
}

const toolNames = async ({ client }: Awaited<ReturnType<typeof connect>>) =>
  (await client.listTools()).tools.map((tool) => tool.name).toSorted()

describe.each(["legacy", "modern"] as const)("an agent of the %s protocol", (era) => {
  test("reads, records maintenance and schedules a forecast", async () => {
    const agent = await connect(alice, { era })
    const { data: list } = await agent.call("listar_vehiculos")
    expect(list.vehicles).toEqual([
      { id: car, make: "Seat", model: "León", year: 2019, color: "Rojo", mileage: 90_000 },
    ])

    const { data: saved } = await agent.call("registrar_mantenimiento", {
      vehicle_id: car,
      service_date: "2026-12-20",
      mileage: 95_000,
      notes: "Taller Paco",
      services: [{ type: "oil_change", cost: 89.9 }, { type: "air_filter" }],
    })
    expect(saved).toMatchObject({
      status: "saved",
      operation_id: expect.any(String),
      maintenance: [
        { type: "oil_change", type_label: "Cambio de aceite", cost: 89.9, mileage: 95_000, notes: "Taller Paco" },
        { type: "air_filter", cost: null },
      ],
      vehicle: { id: car, mileage: 95_000 },
      completed_forecast: null,
    })

    const { data: scheduled } = await agent.call("programar_prevision", {
      vehicle_id: car,
      type: "oil_change",
      scheduled_date: "2027-12-20",
      scheduled_mileage: 110_000,
    })
    expect(scheduled).toMatchObject({ status: "saved", forecast: { scheduled_date: "2027-12-20" } })

    const { data: history } = await agent.call("buscar_mantenimientos", { type: "oil_change" })
    expect(history).toMatchObject({ maintenance: [{ vehicle_id: car, service_date: "2026-12-20" }], next_cursor: null })
  })

  test("a token that only reads is offered no tool that writes, and cannot call one", async () => {
    const agent = await connect(alice, { era, canWrite: false })

    expect(await toolNames(agent)).toEqual(["buscar_mantenimientos", "listar_vehiculos", "ver_previsiones"])
    expect(agent.client.getInstructions()).toContain("solo lee")
    await expect(
      agent.call("programar_prevision", { vehicle_id: car, type: "battery", scheduled_date: "2027-01-01" })
    ).rejects.toThrow()
    expect(await count("scheduled_services")).toBe(0)
  })
})

test("the tools say which of them write, and which one replaces a value", async () => {
  const agent = await connect(alice)
  const { tools } = await agent.client.listTools()

  expect(await toolNames(agent)).toEqual([
    "actualizar_kilometraje",
    "buscar_mantenimientos",
    "listar_vehiculos",
    "programar_prevision",
    "registrar_mantenimiento",
    "ver_previsiones",
  ])
  const hints = Object.fromEntries(tools.map(({ name, annotations }) => [name, annotations]))
  for (const name of ["listar_vehiculos", "buscar_mantenimientos", "ver_previsiones"])
    expect(hints[name]).toMatchObject({ readOnlyHint: true })
  for (const name of ["registrar_mantenimiento", "programar_prevision"])
    expect(hints[name]).toMatchObject({ readOnlyHint: false, destructiveHint: false })
  expect(hints.actualizar_kilometraje).toMatchObject({ readOnlyHint: false, destructiveHint: true })
})

test("no answer carries the plate, the VIN or the account", async () => {
  const agent = await connect(alice)
  const forecast = await addForecast(car, { date: "2026-12-24" })
  const answers = [
    await agent.call("listar_vehiculos"),
    await agent.call("ver_previsiones"),
    await agent.call("registrar_mantenimiento", {
      vehicle_id: car,
      service_date: TODAY,
      services: [{ type: "oil_change" }],
      completion: { scheduled_service_id: forecast, service_index: 0 },
    }),
    await agent.call("programar_prevision", { vehicle_id: car, type: "battery", scheduled_mileage: 100_000 }),
    await agent.call("actualizar_kilometraje", { vehicle_id: car, mileage: 91_000 }),
    await agent.call("buscar_mantenimientos"),
  ]

  for (const { text, isError } of answers) {
    expect(isError).toBe(false)
    expect(text).not.toMatch(/SECRETPLATE|SECRETVIN|user_id/)
    expect(text).not.toContain(alice.id)
  }
})

test("an agent neither sees nor touches another account", async () => {
  const agent = await connect(bob)
  const forecast = await addForecast(car, { date: "2026-12-24" })
  const bobCar = await addVehicle(bob)

  expect((await agent.call("listar_vehiculos")).data.vehicles).toHaveLength(1)
  expect((await agent.call("ver_previsiones")).data.forecasts).toEqual([])
  expect((await agent.call("buscar_mantenimientos", { vehicle_id: car })).data.maintenance).toEqual([])
  const attempts = [
    await agent.call("actualizar_kilometraje", { vehicle_id: car, mileage: 1 }),
    await agent.call("registrar_mantenimiento", {
      vehicle_id: car,
      service_date: TODAY,
      services: [{ type: "battery" }],
    }),
    await agent.call("programar_prevision", { vehicle_id: car, type: "battery", scheduled_date: "2027-01-01" }),
    await agent.call("registrar_mantenimiento", {
      vehicle_id: bobCar,
      service_date: TODAY,
      services: [{ type: "oil_change" }],
      completion: { scheduled_service_id: forecast, service_index: 0 },
    }),
  ]
  for (const attempt of attempts) {
    expect(attempt.isError).toBe(true)
    expect(attempt.text).toMatch(/^No se ha guardado nada\./)
  }
  expect(await count("maintenance_records")).toBe(0)
  expect(await count("scheduled_services")).toBe(1)
})

test("a revoked token stops working for an agent that is already connected", async () => {
  const agent = await connect(alice)
  await store.revoke(alice.id, agent.saved.id)

  await expect(agent.call("listar_vehiculos")).rejects.toThrow()
})

test("history comes in pages that neither repeat nor skip records of the same day", async () => {
  const agent = await connect(alice)
  for (const day of ["2026-12-01", "2026-12-01", "2026-12-01", "2026-11-30"])
    await agent.call("registrar_mantenimiento", { vehicle_id: car, service_date: day, services: [{ type: "other" }] })

  const ids: string[] = []
  let cursor: unknown = null
  do {
    const { data } = await agent.call("buscar_mantenimientos", { limit: 2, cursor })
    ids.push(...data.maintenance.map((record: { id: string }) => record.id))
    cursor = data.next_cursor
  } while (cursor)

  expect(new Set(ids).size).toBe(4)
  expect(ids).toHaveLength(4)
})

test("forecasts come by urgency, with the rule of the application", async () => {
  const agent = await connect(alice)
  const other = await addVehicle(alice)
  const later = await addForecast(car, { mileage: 120_000 })
  const soon = await addForecast(car, { date: "2027-01-10" })
  const reached = await addForecast(other, { mileage: 90_000 })
  const now = await addForecast(car, { date: TODAY })
  const late = await addForecast(car, { date: "2026-12-20" })

  const { data } = await agent.call("ver_previsiones")
  expect(data.today).toBe(TODAY)
  expect(
    data.forecasts.map((forecast: Record<string, unknown>) => [forecast.id, forecast.urgency, forecast.days_until])
  ).toEqual([
    [late, "overdue", -5],
    [reached, "overdue", null],
    [now, "today", 0],
    [soon, "upcoming", 16],
    [later, "later", null],
  ])
  expect((await agent.call("ver_previsiones", { vehicle_id: other })).data.forecasts).toHaveLength(1)
})

test("maintenance completes the forecast that it says", async () => {
  const agent = await connect(alice)
  const forecast = await addForecast(car, { date: "2026-12-24" })
  const { data } = await agent.call("registrar_mantenimiento", {
    vehicle_id: car,
    service_date: TODAY,
    services: [{ type: "battery" }, { type: "oil_change" }],
    completion: { scheduled_service_id: forecast, service_index: 1 },
  })

  expect(data.completed_forecast.id).toBe(forecast)
  expect((await agent.call("ver_previsiones")).data.forecasts).toEqual([])
  const { rows } = await database.owner.query(
    "SELECT completed_record_id FROM public.scheduled_services WHERE id = $1",
    [forecast]
  )
  expect(rows[0].completed_record_id).toBe(data.maintenance[1].id)
})

describe("the mileage of a vehicle", () => {
  const read = async () =>
    (await database.owner.query("SELECT * FROM public.vehicles WHERE id = $1", [car])).rows[0] as Record<
      string,
      unknown
    >

  test("changes alone, up or down, and the answer keeps the earlier one", async () => {
    const agent = await connect(alice)
    const before = await read()
    const forecast = await addForecast(car, { mileage: 100_000 })
    const up = await agent.call("actualizar_kilometraje", { vehicle_id: car, mileage: 100_500 })

    expect(up.data).toMatchObject({ status: "saved", vehicle: { id: car, mileage: 100_500 }, previous_mileage: 90_000 })
    expect(await read()).toEqual({ ...before, mileage: 100_500, updated_at: expect.any(Date) })
    expect((await agent.call("ver_previsiones")).data.forecasts).toMatchObject([{ id: forecast, urgency: "overdue" }])

    const down = await agent.call("actualizar_kilometraje", { vehicle_id: car, mileage: 95_000 })
    expect(down.data).toMatchObject({ vehicle: { mileage: 95_000 }, previous_mileage: 100_500 })
  })

  test("is not set again by a repeated call after somebody changed it", async () => {
    const agent = await connect(alice)
    const args = { vehicle_id: car, mileage: 91_000, operation_id: randomUUID() }
    const first = await agent.call("actualizar_kilometraje", args)
    await agent.call("actualizar_kilometraje", { vehicle_id: car, mileage: 92_000 })

    expect((await agent.call("actualizar_kilometraje", args)).data).toEqual(first.data)
    expect((await agent.call("actualizar_kilometraje", { ...args, mileage: 99_000 })).data).toMatchObject({
      status: "already_saved",
      vehicle: { mileage: 91_000 },
    })
    expect((await read()).mileage).toBe(92_000)
  })

  test("does not accept the operation id of something else", async () => {
    const agent = await connect(alice)
    const { data } = await agent.call("programar_prevision", {
      vehicle_id: car,
      type: "battery",
      scheduled_date: "2027-01-01",
    })
    const result = await agent.call("actualizar_kilometraje", {
      vehicle_id: car,
      mileage: 91_000,
      operation_id: data.operation_id,
    })

    expect(result.text).toMatch(/^No se ha guardado nada\./)
    expect((await read()).mileage).toBe(90_000)
  })

  test.each([-1, 90_000.5, 2_147_483_648, null, "91000"])("cannot be %s", async (mileage) => {
    const agent = await connect(alice)

    expect((await agent.call("actualizar_kilometraje", { vehicle_id: car, mileage })).isError).toBe(true)
    expect((await read()).mileage).toBe(90_000)
  })
})

describe("repeating a call with its operation id", () => {
  test("saves maintenance once, also when the day has changed since", async () => {
    const agent = await connect(alice)
    const args = {
      vehicle_id: car,
      service_date: "2026-12-20",
      services: [{ type: "battery", cost: 120 }],
      operation_id: randomUUID(),
    }
    const first = await agent.call("registrar_mantenimiento", args)
    const again = await agent.call("registrar_mantenimiento", args)
    today = "2026-12-26"
    const nextDay = await agent.call("registrar_mantenimiento", args)

    expect(again.data).toEqual(first.data)
    expect(nextDay.data).toMatchObject({ status: "already_saved", maintenance: first.data.maintenance })
    expect(await count("maintenance_records")).toBe(1)
  })

  test("saves a forecast once, and says so when the data is not the same", async () => {
    const agent = await connect(alice)
    const args = { vehicle_id: car, type: "battery", scheduled_date: "2027-03-01", operation_id: randomUUID() }
    const first = await agent.call("programar_prevision", args)
    const again = await agent.call("programar_prevision", args)
    const changed = await agent.call("programar_prevision", { ...args, scheduled_date: "2027-04-01" })

    expect(again.data).toEqual(first.data)
    expect(changed.data).toMatchObject({ status: "already_saved", forecast: { scheduled_date: "2027-03-01" } })
    expect(await count("scheduled_services")).toBe(1)
  })

  test("saves it if the first call never arrived, and at once if both arrive together", async () => {
    const agent = await connect(alice)
    const args = {
      vehicle_id: car,
      service_date: TODAY,
      services: [{ type: "battery" }],
      operation_id: randomUUID(),
    }
    const answers = await Promise.all([
      agent.call("registrar_mantenimiento", args),
      agent.call("registrar_mantenimiento", args),
    ])

    expect(answers[0]?.data).toEqual(answers[1]?.data)
    expect(await count("maintenance_records")).toBe(1)
  })
})

test.each([
  ["a misspelt field", { km: 95_000 }],
  ["a day that does not exist", { service_date: "2026-02-30" }],
  ["a future day", { service_date: "2026-12-26" }],
  ["an unknown type", { services: [{ type: "wash" }] }],
  ["a cost with fractions of a cent", { services: [{ type: "battery", cost: 1.005 }] }],
  ["a negative cost", { services: [{ type: "battery", cost: -1 }] }],
  ["no work at all", { services: [] }],
  ["a completion that points to no work", { completion: { scheduled_service_id: randomUUID(), service_index: 3 } }],
  ["a vehicle that does not exist", { vehicle_id: randomUUID() }],
])("maintenance with %s saves nothing", async (_case, change) => {
  const agent = await connect(alice)
  const result = await agent.call("registrar_mantenimiento", {
    vehicle_id: car,
    service_date: TODAY,
    services: [{ type: "battery" }],
    ...change,
  })

  expect(result.isError).toBe(true)
  expect(await count("maintenance_records")).toBe(0)
})

test("a forecast needs a date or a mileage", async () => {
  const agent = await connect(alice)
  const result = await agent.call("programar_prevision", { vehicle_id: car, type: "battery" })

  expect(result.isError).toBe(true)
  expect(result.text).toContain("Indica una fecha")
})
