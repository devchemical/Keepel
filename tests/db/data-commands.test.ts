import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { executeDataCommand, queryDataOperation, type DataCommand } from "../../lib/data/data-command"
import { createAccount, createTestDatabase, firstRecordId, rpc, type TestAccount, type TestDatabase } from "./support"

let database: TestDatabase
let alice: TestAccount
let bob: TestAccount
const vehicleValues = {
  make: "Receipt",
  model: "Test",
  year: 2026,
  mileage: 0,
  license_plate: null,
  vin: null,
  color: null,
}

beforeAll(async () => {
  database = await createTestDatabase()
  alice = await createAccount(database, "crud-alice")
  bob = await createAccount(database, "crud-bob")
}, 60_000)
afterAll(() => database?.close())

function command(action: DataCommand["action"], id: string, values: unknown): DataCommand {
  return { operationId: randomUUID(), action, id, values } as DataCommand
}

test("receipts confirm the affected row, replay identically and refuse a reused identity", async () => {
  const id = randomUUID()
  const create = command("vehicle.create", id, vehicleValues)
  const saved = await executeDataCommand(alice.api, alice.id, create)
  expect(saved).toMatchObject({ status: "success", receipt: { action: "vehicle.create", row: { id, mileage: 0 } } })
  expect(await executeDataCommand(alice.api, alice.id, create)).toEqual(saved)
  expect(await queryDataOperation(alice.api, alice.id, create)).toEqual(saved)
  // Same operation identity with a different payload is a confirmed rejection, not a second write.
  expect(
    await executeDataCommand(alice.api, alice.id, {
      ...create,
      values: { ...vehicleValues, make: "Changed" },
    } as DataCommand)
  ).toEqual({ status: "rejected" })
  const [row] = await alice.sql<{ make: string }>("SELECT make FROM public.vehicles WHERE id = $1", [id])
  expect(row?.make).toBe("Receipt")
})

test("another account can neither read a receipt nor change the owner's rows", async () => {
  const id = randomUUID()
  const create = command("vehicle.create", id, vehicleValues)
  expect((await executeDataCommand(alice.api, alice.id, create)).status).toBe("success")
  expect((await rpc(bob, "get_data_operation", { p_operation_id: create.operationId })).data).toBeNull()
  expect(await executeDataCommand(bob.api, bob.id, command("vehicle.delete", id, {}))).toEqual({ status: "rejected" })
  expect(await executeDataCommand(bob.api, bob.id, command("vehicle.update", id, vehicleValues))).toEqual({
    status: "rejected",
  })
  expect(await alice.sql("SELECT id FROM public.vehicles WHERE id = $1", [id])).toEqual([{ id }])
})

test("a rejected command leaves no receipt", async () => {
  const missing = command("vehicle.delete", randomUUID(), {})
  expect(await executeDataCommand(alice.api, alice.id, missing)).toEqual({ status: "rejected" })
  expect((await rpc(alice, "get_data_operation", { p_operation_id: missing.operationId })).data).toBeNull()
  expect(await queryDataOperation(alice.api, alice.id, missing)).toEqual({ status: "unknown" })
})

test("forecasts follow their lifecycle and deleting a completing record returns the forecast to pending", async () => {
  const vehicleId = randomUUID()
  expect(
    (await executeDataCommand(alice.api, alice.id, command("vehicle.create", vehicleId, vehicleValues))).status
  ).toBe("success")
  const scheduleId = randomUUID()
  const schedule = {
    vehicle_id: vehicleId,
    type: "oil_change",
    description: null,
    scheduled_date: null,
    scheduled_mileage: 10000,
    notes: null,
  }
  expect((await executeDataCommand(alice.api, alice.id, command("schedule.create", scheduleId, schedule))).status).toBe(
    "success"
  )
  const { vehicle_id: _vehicle, ...scheduleValues } = schedule
  const updated = await executeDataCommand(
    alice.api,
    alice.id,
    command("schedule.update", scheduleId, { ...scheduleValues, scheduled_date: "2026-03-01" })
  )
  expect(updated).toMatchObject({
    status: "success",
    receipt: { row: { scheduled_date: "2026-03-01", status: "pending" } },
  })
  // A schedule needs a date or a mileage; the database refuses it even past browser validation.
  const withoutCriterion = await rpc(alice, "mutate_data", {
    p_operation_id: randomUUID(),
    p_action: "schedule.update",
    p_id: scheduleId,
    p_values: { ...scheduleValues, scheduled_mileage: null, scheduled_date: null },
  })
  expect(withoutCriterion.error?.code).toBe("P0001")

  const batch = await rpc(alice, "create_maintenance_batch", {
    p_operation_id: randomUUID(),
    p_vehicle_id: vehicleId,
    p_today: "2026-03-01",
    p_batch: {
      service_date: "2026-03-01",
      mileage: 10000,
      notes: null,
      services: [{ type: "oil_change", description: null, cost: 49.9 }],
    },
    p_completion: { scheduled_service_id: scheduleId, service_index: 0 },
  })
  expect(batch.error).toBeNull()
  const recordId = firstRecordId(batch.data)
  expect((await rpc(alice, "completed_forecast", { recordId })).data).toEqual({
    type: "oil_change",
    scheduled_date: "2026-03-01",
  })
  expect((await executeDataCommand(alice.api, alice.id, command("maintenance.delete", recordId, {}))).status).toBe(
    "success"
  )
  const [forecast] = await alice.sql<{ status: string; completed_record_id: string | null }>(
    "SELECT status, completed_record_id FROM public.scheduled_services WHERE id = $1",
    [scheduleId]
  )
  expect(forecast).toEqual({ status: "pending", completed_record_id: null })
  expect((await executeDataCommand(alice.api, alice.id, command("schedule.cancel", scheduleId, {}))).status).toBe(
    "success"
  )
  // A cancelled forecast never changes again.
  expect(await executeDataCommand(alice.api, alice.id, command("schedule.cancel", scheduleId, {}))).toEqual({
    status: "rejected",
  })
})

test("maintenance edits keep cent precision and reject unknown types", async () => {
  const vehicleId = randomUUID()
  await executeDataCommand(alice.api, alice.id, command("vehicle.create", vehicleId, vehicleValues))
  const batch = await rpc(alice, "create_maintenance_batch", {
    p_operation_id: randomUUID(),
    p_vehicle_id: vehicleId,
    p_today: "2026-01-02",
    p_batch: {
      service_date: "2026-01-02",
      mileage: null,
      notes: null,
      services: [{ type: "other", description: null, cost: null }],
    },
  })
  const recordId = firstRecordId(batch.data)
  const values = {
    type: "battery",
    description: "12V",
    cost: 120.5,
    mileage: 10,
    service_date: "2026-01-02",
    notes: null,
  }
  expect(await executeDataCommand(alice.api, alice.id, command("maintenance.update", recordId, values))).toMatchObject({
    status: "success",
    receipt: { row: { type: "battery", cost: 120.5 } },
  })
  const unknownType = await rpc(alice, "mutate_data", {
    p_operation_id: randomUUID(),
    p_action: "maintenance.update",
    p_id: recordId,
    p_values: { ...values, type: "teleport" },
  })
  expect(unknownType.error?.code).toBe("23514")
})

test("deleting a vehicle cascades its records and forecasts", async () => {
  const vehicleId = randomUUID()
  await executeDataCommand(alice.api, alice.id, command("vehicle.create", vehicleId, vehicleValues))
  await rpc(alice, "create_maintenance_batch", {
    p_operation_id: randomUUID(),
    p_vehicle_id: vehicleId,
    p_today: "2026-01-02",
    p_batch: {
      service_date: "2026-01-02",
      mileage: 5,
      notes: null,
      services: [{ type: "other", description: null, cost: 1 }],
    },
  })
  expect((await executeDataCommand(alice.api, alice.id, command("vehicle.delete", vehicleId, {}))).status).toBe(
    "success"
  )
  expect(await alice.sql("SELECT id FROM public.maintenance_records WHERE vehicle_id = $1", [vehicleId])).toEqual([])
  expect(await alice.sql("SELECT id FROM public.scheduled_services WHERE vehicle_id = $1", [vehicleId])).toEqual([])
})
