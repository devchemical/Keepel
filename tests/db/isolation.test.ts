import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { createAccount, createTestDatabase, rpc, type TestAccount, type TestDatabase } from "./support"

let database: TestDatabase
let alice: TestAccount
let bob: TestAccount
const vehicle = (make: string) => ({
  make,
  model: "Isolation",
  year: 2020,
  mileage: 0,
  license_plate: null,
  vin: null,
  color: null,
})

beforeAll(async () => {
  database = await createTestDatabase()
  alice = await createAccount(database, "alice")
  bob = await createAccount(database, "bob")
}, 60_000)
afterAll(() => database?.close())

async function sqlState(promise: Promise<unknown>) {
  try {
    await promise
    return null
  } catch (error) {
    return (error as { code?: string }).code ?? "no-code"
  }
}

test("each account reads only its own rows", async () => {
  const own = randomUUID()
  const other = randomUUID()
  for (const [account, id] of [
    [alice, own],
    [bob, other],
  ] as const) {
    const result = await rpc(account, "mutate_data", {
      p_operation_id: randomUUID(),
      p_action: "vehicle.create",
      p_id: id,
      p_values: vehicle("Mine"),
    })
    expect(result.error).toBeNull()
  }
  expect(await alice.sql("SELECT id FROM public.vehicles")).toEqual([{ id: own }])
  expect(await bob.sql("SELECT id FROM public.vehicles")).toEqual([{ id: other }])
  expect(await alice.sql("SELECT id FROM public.vehicles WHERE id = $1", [other])).toEqual([])
})

test("the request role cannot write tables directly; every write goes through receipt functions", async () => {
  const [row] = await alice.sql<{ id: string }>("SELECT id FROM public.vehicles")
  expect(await sqlState(alice.sql("UPDATE public.vehicles SET make = 'x' WHERE id = $1", [row?.id]))).toBe("42501")
  expect(await sqlState(alice.sql("DELETE FROM public.vehicles WHERE id = $1", [row?.id]))).toBe("42501")
  expect(
    await sqlState(
      alice.sql("INSERT INTO public.vehicles(user_id, make, model, year) VALUES ($1, 'a', 'b', 2000)", [alice.id])
    )
  ).toBe("42501")
})

test("credentials, receipts and sessions are unreachable from the request role", async () => {
  expect(await sqlState(alice.sql('SELECT * FROM auth."user"'))).toBe("42501")
  expect(await sqlState(alice.sql('SELECT * FROM auth."session"'))).toBe("42501")
  expect(await sqlState(alice.sql('SELECT * FROM auth."account"'))).toBe("42501")
  expect(await sqlState(alice.sql("SELECT * FROM keepel_private.data_operations"))).toBe("42501")
})

test("the application login role reaches no application rows without a scoped transaction", async () => {
  expect(await sqlState(database.app.query("SELECT * FROM public.vehicles"))).toBe("42501")
  const client = await database.app.connect()
  try {
    await client.query("BEGIN; SET LOCAL ROLE authenticated")
    // Without a verified account auth.uid() is NULL: no rows, and every function refuses.
    expect((await client.query("SELECT id FROM public.vehicles")).rows).toEqual([])
    expect(
      await sqlState(
        client.query("SELECT public.mutate_data($1, 'vehicle.delete', $2, '{}'::jsonb)", [randomUUID(), randomUUID()])
      )
    ).toBe("42501")
  } finally {
    await client.query("ROLLBACK")
    client.release()
  }
})

test("the mileage function refuses the login role and a transaction without an account", async () => {
  const call = "SELECT public.set_vehicle_mileage($1, $2, 1)"
  const values = [randomUUID(), randomUUID()]
  expect(await sqlState(database.app.query(call, values))).toBe("42501")
  const client = await database.app.connect()
  try {
    await client.query("BEGIN; SET LOCAL ROLE authenticated")
    expect(await sqlState(client.query(call, values))).toBe("42501")
  } finally {
    await client.query("ROLLBACK")
    client.release()
  }
})

test("deleting an account cascades to its data and receipts", async () => {
  const doomed = await createAccount(database, "doomed")
  const id = randomUUID()
  const operation = randomUUID()
  expect(
    (
      await rpc(doomed, "mutate_data", {
        p_operation_id: operation,
        p_action: "vehicle.create",
        p_id: id,
        p_values: vehicle("Gone"),
      })
    ).error
  ).toBeNull()
  await database.owner.query('DELETE FROM auth."user" WHERE id = $1', [doomed.id])
  const remaining = await database.owner.query(
    `SELECT (SELECT count(*) FROM public.vehicles WHERE id = $1)::int AS vehicles,
            (SELECT count(*) FROM keepel_private.data_operations WHERE operation_id = $2)::int AS receipts`,
    [id, operation]
  )
  expect(remaining.rows[0]).toEqual({ vehicles: 0, receipts: 0 })
})
