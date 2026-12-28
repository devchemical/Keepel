import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  readDataSnapshot,
  readMaintenanceHistory,
  readMaintenanceSummary,
  type HistoryCursor,
} from "../../lib/data/queries"
import { createAccount, createTestDatabase, rpc, type TestAccount, type TestDatabase } from "./support"

let database: TestDatabase
let alice: TestAccount
let bob: TestAccount
let vehicleId: string
let secondVehicleId: string

async function createVehicle(account: TestAccount, make: string) {
  const id = randomUUID()
  const result = await rpc(account, "mutate_data", {
    p_operation_id: randomUUID(),
    p_action: "vehicle.create",
    p_id: id,
    p_values: { make, model: "History", year: 2020, mileage: 0, license_plate: null, vin: null, color: null },
  })
  if (result.error) throw new Error("vehicle setup failed")
  return id
}

beforeAll(async () => {
  database = await createTestDatabase()
  alice = await createAccount(database, "history")
  bob = await createAccount(database, "history-other")
  vehicleId = await createVehicle(alice, "First")
  secondVehicleId = await createVehicle(alice, "Second")
  // 30 records on three tied days exercise the keyset tie-breaker.
  const services = Array.from({ length: 10 }, () => ({ type: "other", description: null, cost: 1.25 }))
  for (const day of ["2026-01-01", "2026-01-02", "2026-01-03"]) {
    const result = await rpc(alice, "create_maintenance_batch", {
      p_operation_id: randomUUID(),
      p_vehicle_id: vehicleId,
      p_today: "2026-01-03",
      p_batch: { service_date: day, mileage: null, notes: null, services },
    })
    if (result.error) throw new Error("history setup failed")
  }
  await rpc(alice, "create_maintenance_batch", {
    p_operation_id: randomUUID(),
    p_vehicle_id: secondVehicleId,
    p_today: "2026-01-03",
    p_batch: {
      service_date: "2026-01-03",
      mileage: null,
      notes: null,
      services: [{ type: "battery", description: null, cost: null }],
    },
  })
}, 60_000)
afterAll(() => database?.close())

test("keyset pages visit every record once in (service_date, id) descending order", async () => {
  const seen: { id: string; service_date: string }[] = []
  let cursor: HistoryCursor | undefined
  for (;;) {
    const page = await readMaintenanceHistory(alice.api, { vehicleId }, cursor, 7)
    if (!page.length) break
    seen.push(...page)
    const last = page.at(-1)
    if (!last) break
    cursor = { service_date: last.service_date, id: last.id }
  }
  expect(seen).toHaveLength(30)
  expect(new Set(seen.map((row) => row.id)).size).toBe(30)
  const sorted = seen.toSorted((a, b) => b.service_date.localeCompare(a.service_date) || b.id.localeCompare(a.id))
  expect(seen).toEqual(sorted)
})

test("history is scoped to the account and the requested vehicle", async () => {
  expect(await readMaintenanceHistory(bob.api, { vehicleId })).toEqual([])
  expect(await readMaintenanceHistory(alice.api, { vehicleId: secondVehicleId })).toHaveLength(1)
  expect(await readMaintenanceHistory(alice.api)).toHaveLength(25)
})

test("history can be limited to one type", async () => {
  expect(await readMaintenanceHistory(alice.api, { type: "battery" })).toHaveLength(1)
  expect(await readMaintenanceHistory(alice.api, { vehicleId, type: "battery" })).toEqual([])
})

test("the summary adds up every record by year and type, and treats a missing cost as zero", async () => {
  expect(await readMaintenanceSummary(alice.api, vehicleId)).toEqual([
    { year: 2026, type: "other", record_count: 30, total_cost: 37.5 },
  ])
  expect(await readMaintenanceSummary(alice.api, secondVehicleId)).toEqual([
    { year: 2026, type: "battery", record_count: 1, total_cost: 0 },
  ])
  expect(await readMaintenanceSummary(bob.api, vehicleId)).toEqual([])
})

test("recent activity has one entry per vehicle and day, and leaves out older records and other accounts", async () => {
  const carol = await createAccount(database, "activity")
  const id = await createVehicle(carol, "Activity")
  await database.owner.query(
    `INSERT INTO public.maintenance_records(user_id, vehicle_id, type, cost, service_date)
     SELECT $2, $1, 'other', cost, current_date - days
     FROM (VALUES (10, 5.5), (10, 4.5), (3, NULL), (800, 99)) AS seed(days, cost)`,
    [id, carol.id]
  )
  const { activity } = await readDataSnapshot(carol.api)
  expect(activity.map(({ vehicle_id, total_cost }) => ({ vehicle_id, total_cost }))).toEqual([
    { vehicle_id: id, total_cost: 10 },
    { vehicle_id: id, total_cost: 0 },
  ])
  expect((await readDataSnapshot(bob.api)).activity).toEqual([])
})

test("the snapshot keeps the JSON shapes the browser validates", async () => {
  const snapshot = await readDataSnapshot(alice.api)
  expect(snapshot.vehicles.map((vehicle) => vehicle.id)).toEqual([secondVehicleId, vehicleId])
  expect(snapshot.maintenanceRecords).toHaveLength(5)
  const [record] = snapshot.maintenanceRecords
  expect(record).toMatchObject({ service_date: "2026-01-03" })
  expect(typeof record?.created_at).toBe("string")
  expect(snapshot.totals).toEqual({ record_count: 31, total_cost: 37.5 })
  expect(snapshot.scheduledServices).toEqual([])
})
