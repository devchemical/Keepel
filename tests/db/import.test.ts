import { randomUUID } from "node:crypto"
import bcrypt from "bcryptjs"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { verifyStoredPassword } from "../../lib/auth/better-auth-options"
import { readDataSnapshot } from "../../lib/data/queries"
import { importSupabaseExport, parseExport, type SupabaseExport } from "../../scripts/import-supabase-export"
import { createAccount, createTestDatabase, type TestDatabase } from "./support"

let database: TestDatabase
beforeAll(async () => {
  database = await createTestDatabase()
}, 60_000)
afterAll(() => database?.close())

const ana = randomUUID()
const google = randomUUID()
const vehicle = randomUUID()
const record = randomUUID()
const schedule = randomUUID()
const stamp = "2026-01-01T10:00:00.123456+00:00"

async function exportDocument(): Promise<SupabaseExport> {
  return parseExport({
    format: "keepel-supabase-export/1",
    users: [
      {
        id: ana,
        email: "ana@example.com",
        encrypted_password: await bcrypt.hash("legacy-password", 4),
        email_confirmed_at: stamp,
        name: "Ana",
        image: null,
        created_at: stamp,
        updated_at: stamp,
      },
      {
        id: google,
        email: "g@example.com",
        encrypted_password: null,
        email_confirmed_at: stamp,
        name: null,
        created_at: stamp,
      },
    ],
    identities: [
      { user_id: google, provider: "google", provider_id: "109876543210", created_at: stamp, updated_at: stamp },
    ],
    vehicles: [
      {
        id: vehicle,
        user_id: ana,
        make: "Seat",
        model: "León",
        year: 2019,
        license_plate: null,
        vin: null,
        color: null,
        mileage: 85000,
        created_at: stamp,
        updated_at: stamp,
      },
    ],
    maintenance_records: [
      {
        id: record,
        vehicle_id: vehicle,
        user_id: ana,
        type: "oil_change",
        description: null,
        cost: 89.95,
        mileage: 85000,
        service_date: "2026-01-01",
        notes: null,
        created_at: stamp,
        updated_at: stamp,
      },
    ],
    scheduled_services: [
      {
        id: schedule,
        vehicle_id: vehicle,
        user_id: ana,
        type: "oil_change",
        description: null,
        scheduled_date: "2026-01-01",
        scheduled_mileage: null,
        status: "completed",
        notes: null,
        completed_record_id: record,
        created_at: stamp,
        updated_at: stamp,
      },
    ],
    maintenance_operations: [{ user_id: ana, operation_id: randomUUID(), request: { a: 1 }, result: { b: 2 } }],
    data_operations: [],
  })
}

test("imports accounts, credentials, identities, data and receipts in one verified transaction", async () => {
  const client = await database.owner.connect()
  try {
    await client.query("BEGIN")
    const counts = await importSupabaseExport(client, await exportDocument())
    await client.query("COMMIT")
    expect(counts).toEqual({
      users: 2,
      credentials: 1,
      google: 1,
      vehicles: 1,
      maintenance_records: 1,
      scheduled_services: 1,
      receipts: 1,
    })
  } finally {
    client.release()
  }

  const users = await database.owner.query('SELECT id, name, "emailVerified" FROM auth."user" ORDER BY email')
  expect(users.rows).toEqual([
    { id: ana, name: "Ana", emailVerified: true },
    { id: google, name: "g", emailVerified: true },
  ])
  const credential = await database.owner.query<{ password: string }>(
    `SELECT password FROM auth."account" WHERE "userId" = $1 AND "providerId" = 'credential'`,
    [ana]
  )
  expect(await verifyStoredPassword({ hash: credential.rows[0]?.password ?? "", password: "legacy-password" })).toBe(
    true
  )
  const identity = await database.owner.query(`SELECT "accountId" FROM auth."account" WHERE "providerId" = 'google'`)
  expect(identity.rows).toEqual([{ accountId: "109876543210" }])
})

test("the imported owner reads exactly their data through the application path", async () => {
  const account = await createAccount(database, "outsider")
  expect((await readDataSnapshot(account.api)).vehicles).toEqual([])
  const rows = await database.owner.query(
    "SELECT cost::float8 AS cost, service_date::text FROM public.maintenance_records"
  )
  expect(rows.rows).toEqual([{ cost: 89.95, service_date: "2026-01-01" }])
})

test("refuses to import into a database that already has accounts", async () => {
  const client = await database.owner.connect()
  try {
    await client.query("BEGIN")
    await expect(importSupabaseExport(client, await exportDocument())).rejects.toThrow("already has accounts")
    await client.query("ROLLBACK")
  } finally {
    client.release()
  }
})
