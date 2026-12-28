import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { createAccount, createTestDatabase, rpc, type TestAccount, type TestDatabase } from "./support"

let database: TestDatabase
let alice: TestAccount
let bob: TestAccount
let vehicleId: string

beforeAll(async () => {
  database = await createTestDatabase()
  alice = await createAccount(database, "batch")
  bob = await createAccount(database, "batch-bob")
  vehicleId = randomUUID()
  const created = await rpc(alice, "mutate_data", {
    p_operation_id: randomUUID(),
    p_action: "vehicle.create",
    p_id: vehicleId,
    p_values: { make: "Test", model: "Batch", year: 2020, mileage: 10, license_plate: null, vin: null, color: null },
  })
  if (created.error) throw new Error("vehicle setup failed")
}, 60_000)
afterAll(() => database?.close())

type Receipt = { records: { id: string; cost: number | null; mileage: number | null }[]; vehicle: { mileage: number } }
const batch = (services: unknown[], mileage: number | null = 0, service_date = "2026-01-02") => ({
  service_date,
  mileage,
  notes: null,
  services,
})
const service = { type: "oil_change", description: null, cost: 0 }
const send = (
  account: TestAccount,
  payload: unknown = batch([service]),
  operation = randomUUID(),
  completion?: unknown
) =>
  rpc(account, "create_maintenance_batch", {
    p_operation_id: operation,
    p_vehicle_id: vehicleId,
    p_today: "2026-01-02",
    p_batch: payload,
    ...(completion === undefined ? {} : { p_completion: completion }),
  })
const mileage = async () =>
  (await alice.sql<{ mileage: number }>("SELECT mileage FROM public.vehicles WHERE id = $1", [vehicleId]))[0]?.mileage
const recordCount = async () =>
  (
    await alice.sql<{ count: number }>(
      "SELECT count(*)::int AS count FROM public.maintenance_records WHERE vehicle_id = $1",
      [vehicleId]
    )
  )[0]?.count

test("a valid batch preserves zero and null; an invalid row rolls back the whole batch", async () => {
  const valid = await send(alice, batch([service, { type: "other", cost: null, description: null }]))
  expect(valid.error).toBeNull()
  const receipt = valid.data as Receipt
  expect(receipt.records).toHaveLength(2)
  expect(receipt.records[0]).toMatchObject({ cost: 0, mileage: 0 })
  expect(receipt.records[1]?.cost).toBeNull()
  const invalid = await send(alice, batch([service, { description: "incomplete" }], 500))
  expect(invalid.error?.code).toBe("P0001")
  expect(await recordCount()).toBe(2)
  expect(await mileage()).toBe(10)
})

test("an operation identity applies exactly once, including concurrent retries", async () => {
  const operation = randomUUID()
  const payload = batch([service], 100)
  const attempts = await Promise.all([send(alice, payload, operation), send(alice, payload, operation)])
  for (const attempt of attempts) expect(attempt.error).toBeNull()
  expect(attempts[0].data).toEqual(attempts[1].data)
  expect((await rpc(alice, "get_maintenance_batch_operation", { p_operation_id: operation })).data).toEqual(
    attempts[0].data
  )
  const ids = (attempts[0].data as Receipt).records.map((row) => row.id)
  expect(await alice.sql("SELECT id FROM public.maintenance_records WHERE id = ANY($1::uuid[])", [ids])).toHaveLength(1)
  expect((await send(alice, batch([service], 101), operation)).error).not.toBeNull()
  expect((await rpc(alice, "get_maintenance_batch_operation", { p_operation_id: randomUUID() })).data).toBeNull()
})

test("only performed days raise mileage and nothing lowers it", async () => {
  expect((await send(alice, batch([service], 50000, "2026-01-03"))).error).toBeNull()
  expect(await mileage()).toBe(100)
  const results = await Promise.all([
    send(alice, batch([service], 2000)),
    send(alice, batch([service], 1000, "2020-01-01")),
  ])
  results.forEach((result) => expect(result.error).toBeNull())
  expect(await mileage()).toBe(2000)
  expect((await send(alice, batch([service], 50, "2019-01-01"))).error).toBeNull()
  expect(await mileage()).toBe(2000)
  expect(((await send(alice, batch([service], null))).data as Receipt).records[0]?.mileage).toBeNull()
})

test("malformed numbers, types, dates and completions are rejected without a receipt", async () => {
  for (const payload of [
    batch([{ ...service, cost: -1 }]),
    batch([{ ...service, cost: 1.234 }]),
    batch([{ ...service, cost: "1" }]),
    batch([{ ...service, type: "teleport" }]),
    batch([service], -5),
    batch([service], 1.5),
    batch([service], 0, "2026-02-30"),
    batch([]),
    { ...batch([service]), extra: true },
  ]) {
    const operation = randomUUID()
    const result = await send(alice, payload, operation)
    expect(result.error, JSON.stringify(payload)).not.toBeNull()
    expect((await rpc(alice, "get_maintenance_batch_operation", { p_operation_id: operation })).data).toBeNull()
  }
})

test("another account cannot use the owner's vehicle, forecast or receipt", async () => {
  const operation = randomUUID()
  expect((await send(alice, batch([service]), operation)).error).toBeNull()
  expect((await send(bob, batch([service]))).error?.code).toBe("42501")
  expect((await rpc(bob, "get_maintenance_batch_operation", { p_operation_id: operation })).data).toBeNull()
})

test("a completion resolves one pending forecast once and never from a future day", async () => {
  const scheduleId = randomUUID()
  const created = await rpc(alice, "mutate_data", {
    p_operation_id: randomUUID(),
    p_action: "schedule.create",
    p_id: scheduleId,
    p_values: {
      vehicle_id: vehicleId,
      type: "battery",
      description: null,
      scheduled_date: "2026-01-01",
      scheduled_mileage: null,
      notes: null,
    },
  })
  expect(created.error).toBeNull()
  const completion = { scheduled_service_id: scheduleId, service_index: 0 }
  expect((await send(alice, batch([service], 0, "2026-01-05"), randomUUID(), completion)).error).not.toBeNull()
  const attempts = await Promise.all([
    send(alice, batch([service]), randomUUID(), completion),
    send(alice, batch([service]), randomUUID(), completion),
  ])
  expect(attempts.filter((attempt) => attempt.error === null)).toHaveLength(1)
  expect(attempts.filter((attempt) => attempt.error !== null)).toHaveLength(1)
  const [forecast] = await alice.sql<{ status: string }>("SELECT status FROM public.scheduled_services WHERE id = $1", [
    scheduleId,
  ])
  expect(forecast?.status).toBe("completed")
})
