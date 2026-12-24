/**
 * The Playwright suite runs the real app against a real, disposable Postgres database. The
 * controlled-services process prepares it once and exposes test-only seeding over HTTP.
 */
import bcrypt from "bcryptjs"
import type { Pool, PoolClient } from "pg"
import { cloneTemplate, dropDatabase, ensureTestContainer, prepareTemplate } from "../../support/test-postgres"
import { E2E_DATABASE, ownerUrl } from "../../support/test-postgres-config"

export const E2E_OWNER_URL = ownerUrl(E2E_DATABASE)

export const E2E_PASSWORD = "correct-horse"
export const E2E_ACCOUNTS = [
  { id: "00000000-0000-4000-8000-000000000051", email: "driver@keepel.test", name: "Ada Driver" },
  { id: "00000000-0000-4000-8000-000000000052", email: "other@keepel.test", name: "Ada Driver" },
] as const
export const SYNTHETIC_VEHICLE_ID = "00000000-0000-4000-8000-000000000093"
export const SYNTHETIC_FORECAST_ID = "00000000-0000-4000-8000-000000000094"
const DRIVER_ID = E2E_ACCOUNTS[0].id
const STAMP = "2026-01-01T00:00:00Z"

export async function prepareE2EDatabase() {
  await ensureTestContainer()
  await prepareTemplate()
  await dropDatabase(E2E_DATABASE)
  await cloneTemplate(E2E_DATABASE)
}

export interface E2EReset {
  /** Seed the synthetic vehicle (and optional history and forecasts) for the driver. */
  maintenance?: boolean
  emptyVehicles?: boolean
  vehicleMileage?: number
  /** More vehicles for the driver, besides the synthetic one. */
  otherVehicles?: { id: string; make: string; model: string; license_plate?: string }[]
  maintenanceSchedule?: boolean
  schedules?: Record<string, unknown>[]
  records?: Record<string, unknown>[]
}

const VEHICLE_COLUMNS = ["id", "user_id", "make", "model", "year", "license_plate", "created_at", "updated_at"]
const RECORD_COLUMNS = [
  "id",
  "vehicle_id",
  "user_id",
  "type",
  "description",
  "cost",
  "mileage",
  "service_date",
  "notes",
  "created_at",
  "updated_at",
]
const SCHEDULE_COLUMNS = [
  "id",
  "vehicle_id",
  "user_id",
  "type",
  "description",
  "scheduled_date",
  "scheduled_mileage",
  "status",
  "notes",
  "completed_record_id",
  "created_at",
  "updated_at",
]

async function insert(client: PoolClient, table: string, columns: string[], row: Record<string, unknown>) {
  await client.query(
    `INSERT INTO public.${table} (${columns.join(", ")}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})`,
    columns.map((column) => row[column] ?? null)
  )
}

/** Restores the two known accounts and the requested synthetic data; clears every session. */
export async function resetE2EData(pool: Pool, options: E2EReset) {
  const passwordHash = await bcrypt.hash(E2E_PASSWORD, 4)
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query(
      'TRUNCATE auth."session", auth."verification", keepel_private.data_operations, keepel_private.maintenance_operations'
    )
    await client.query('DELETE FROM auth."user"')
    for (const account of E2E_ACCOUNTS) {
      await client.query(`INSERT INTO auth."user" (id, name, email, "emailVerified") VALUES ($1, $2, $3, true)`, [
        account.id,
        account.name,
        account.email,
      ])
      await client.query(
        `INSERT INTO auth."account" ("accountId", "providerId", "userId", password, "updatedAt")
         VALUES ($1::text, 'credential', $1::uuid, $2, now())`,
        [account.id, passwordHash]
      )
    }
    if (options.maintenance && !options.emptyVehicles) {
      await client.query(
        `INSERT INTO public.vehicles (id, user_id, make, model, year, mileage, created_at, updated_at)
         VALUES ($1, $2, 'Synthetic', 'Maintenance', 2020, $3, $4, $4)`,
        [SYNTHETIC_VEHICLE_ID, DRIVER_ID, options.vehicleMileage ?? 0, STAMP]
      )
      for (const vehicle of options.otherVehicles ?? [])
        await insert(client, "vehicles", VEHICLE_COLUMNS, {
          user_id: DRIVER_ID,
          year: 2021,
          created_at: STAMP,
          updated_at: STAMP,
          ...vehicle,
        })
      const defaults = { vehicle_id: SYNTHETIC_VEHICLE_ID, user_id: DRIVER_ID, created_at: STAMP, updated_at: STAMP }
      for (const record of options.records ?? [])
        await insert(client, "maintenance_records", RECORD_COLUMNS, { ...defaults, ...record })
      const schedules =
        options.schedules ??
        (options.maintenanceSchedule
          ? [{ id: SYNTHETIC_FORECAST_ID, type: "oil_change", scheduled_date: "2026-01-01", status: "pending" }]
          : [])
      for (const schedule of schedules) {
        await insert(client, "scheduled_services", SCHEDULE_COLUMNS, { status: "pending", ...defaults, ...schedule })
      }
    }
    await client.query("COMMIT")
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}

function withoutOrderColumn(row: Record<string, unknown>) {
  const { ctid_order: _order, ...rest } = row
  return rest
}

/** The driver's stored state, in insertion order, for assertions. */
export async function readE2EData(pool: Pool) {
  // Seeded rows share a timestamp and carry ordered ids; rows created in one batch share a
  // timestamp and keep their physical insertion order.
  const rows = async (table: string, tieBreaker: "id" | "ctid_order") =>
    (
      await pool.query(
        `SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at, t.${tieBreaker}), '[]'::jsonb) AS rows
         FROM (SELECT *, ctid AS ctid_order FROM public.${table} WHERE user_id = $1) t`,
        [DRIVER_ID]
      )
    ).rows[0]?.rows as Record<string, unknown>[]
  const records = (await rows("maintenance_records", "ctid_order")).map(withoutOrderColumn)
  const schedules = (await rows("scheduled_services", "id")).map(withoutOrderColumn)
  const vehicles = (await rows("vehicles", "id")).map(withoutOrderColumn)
  return { records, schedules, forecast: schedules[0] ?? null, vehicles }
}
