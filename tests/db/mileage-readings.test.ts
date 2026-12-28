import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { readDataSnapshot } from "../../lib/data/queries"
import { createAccount, createTestDatabase, firstRecordId, rpc, type TestAccount, type TestDatabase } from "./support"

let database: TestDatabase
let alice: TestAccount
let bob: TestAccount

beforeAll(async () => {
  database = await createTestDatabase()
  alice = await createAccount(database, "readings")
  bob = await createAccount(database, "readings-other")
}, 60_000)
afterAll(() => database?.close())

const values = (mileage: number | null) => ({
  make: "Seat",
  model: "León",
  year: 2018,
  license_plate: null,
  vin: null,
  color: null,
  mileage,
})

async function mutate(p_action: string, p_id: string, p_values: Record<string, unknown>) {
  const result = await rpc(alice, "mutate_data", { p_operation_id: randomUUID(), p_action, p_id, p_values })
  if (result.error) throw new Error(`${p_action} failed`)
}

async function createVehicle(mileage: number | null) {
  const id = randomUUID()
  await mutate("vehicle.create", id, values(mileage))
  return id
}

/** Days are asked for as an age, so the test does not depend on when it runs. */
async function readingsOf(vehicleId: string) {
  const { mileageReadings } = await readDataSnapshot(alice.api)
  const [{ today }] = await alice.sql<{ today: string }>("SELECT current_date::text AS today")
  return mileageReadings
    .filter(({ vehicle_id }) => vehicle_id === vehicleId)
    .map(({ day, mileage }) => [(Date.parse(today) - Date.parse(day)) / 86_400_000, mileage])
}

const age = (vehicleId: string, days: number) =>
  database.owner.query("UPDATE public.mileage_readings SET read_on = read_on - $2::int WHERE vehicle_id = $1", [
    vehicleId,
    days,
  ])

test("every change of the mileage of a vehicle leaves a reading, one for each day", async () => {
  const id = await createVehicle(1000)
  await age(id, 40)
  await mutate("vehicle.update", id, values(1500))
  await mutate("vehicle.update", id, values(1600))
  expect(await readingsOf(id)).toEqual([
    [40, 1000],
    [0, 1600],
  ])
})

test("saving a vehicle with the same mileage, without it or with zero leaves none", async () => {
  const id = await createVehicle(1000)
  await age(id, 40)
  await mutate("vehicle.update", id, { ...values(1000), color: "Rojo" })
  await mutate("vehicle.update", id, values(null))
  expect(await readingsOf(id)).toEqual([[40, 1000]])
  expect(await readingsOf(await createVehicle(0))).toEqual([])
})

test("a maintenance from before counts on its day, and not again on the one it was written down", async () => {
  const id = await createVehicle(1000)
  await age(id, 60)
  const [{ today, day }] = await alice.sql<{ today: string; day: string }>(
    "SELECT current_date::text AS today, (current_date - 20)::text AS day"
  )
  const result = await rpc(alice, "create_maintenance_batch", {
    p_operation_id: randomUUID(),
    p_vehicle_id: id,
    p_today: today,
    p_batch: {
      service_date: day,
      mileage: 1800,
      notes: null,
      services: [{ type: "battery", description: null, cost: null }],
    },
  })
  expect(await readingsOf(id)).toEqual([
    [60, 1000],
    [20, 1800],
  ])

  // Without the maintenance, the vehicle still shows what it said.
  await mutate("maintenance.delete", firstRecordId(result.data), {})
  expect(await readingsOf(id)).toEqual([
    [60, 1000],
    [0, 1800],
  ])
})

test("readings belong to their account, are not written directly and go with the vehicle", async () => {
  const id = await createVehicle(1000)
  expect((await readDataSnapshot(bob.api)).mileageReadings).toEqual([])
  expect(await bob.sql("SELECT 1 FROM public.mileage_readings WHERE vehicle_id = $1", [id])).toEqual([])
  await expect(alice.sql("DELETE FROM public.mileage_readings")).rejects.toMatchObject({ code: "42501" })
  await expect(alice.sql("UPDATE public.mileage_readings SET mileage = 1")).rejects.toMatchObject({ code: "42501" })
  await mutate("vehicle.delete", id, {})
  const left = await database.owner.query("SELECT 1 FROM public.mileage_readings WHERE vehicle_id = $1", [id])
  expect(left.rowCount).toBe(0)
})
