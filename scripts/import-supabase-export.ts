/* eslint-disable no-console -- Command-line tool output. */
/**
 * Imports a Supabase export (scripts/supabase-export.sql) into an empty, migrated database.
 *   MIGRATION_DATABASE_URL=postgres://owner:…@host/db bun scripts/import-supabase-export.ts keepel-export.json
 * Everything happens in one transaction; it refuses a database that already has accounts and
 * prints counts only, never row contents or credentials.
 */
import { readFileSync } from "node:fs"
import { Client, type ClientBase } from "pg"

type Row = Record<string, unknown>

export interface SupabaseExport {
  format: "keepel-supabase-export/1"
  users: Row[]
  identities: Row[]
  vehicles: Row[]
  maintenance_records: Row[]
  scheduled_services: Row[]
  maintenance_operations: Row[]
  data_operations: Row[]
}

export type ImportCounts = Record<
  "users" | "credentials" | "google" | "vehicles" | "maintenance_records" | "scheduled_services" | "receipts",
  number
>

const COLUMNS = {
  vehicles: [
    "id",
    "user_id",
    "make",
    "model",
    "year",
    "license_plate",
    "vin",
    "color",
    "mileage",
    "created_at",
    "updated_at",
  ],
  maintenance_records: [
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
  ],
  scheduled_services: [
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
  ],
} as const

export function parseExport(value: unknown): SupabaseExport {
  const data = value as Partial<SupabaseExport> | null
  if (data?.format !== "keepel-supabase-export/1") throw new Error("Not a keepel-supabase-export/1 document")
  for (const key of [
    "users",
    "identities",
    "vehicles",
    "maintenance_records",
    "scheduled_services",
    "maintenance_operations",
    "data_operations",
  ] as const) {
    if (!Array.isArray(data[key])) throw new Error(`Export is missing ${key}`)
  }
  return data as SupabaseExport
}

function displayName(user: Row) {
  const name = typeof user.name === "string" ? user.name.trim() : ""
  return name || String(user.email).split("@")[0] || "Usuario"
}

async function insertRows(db: ClientBase, table: keyof typeof COLUMNS, rows: Row[]) {
  const columns = COLUMNS[table]
  for (const row of rows) {
    await db.query(
      `INSERT INTO public.${table} (${columns.join(", ")}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})`,
      columns.map((column) => row[column] ?? null)
    )
  }
}

/** Runs inside the caller's transaction as the database owner. */
export async function importSupabaseExport(db: ClientBase, data: SupabaseExport): Promise<ImportCounts> {
  const existing = await db.query<{ count: number }>('SELECT count(*)::int AS count FROM auth."user"')
  if ((existing.rows[0]?.count ?? 0) > 0) throw new Error("Target database already has accounts; refusing to import")

  let credentials = 0
  for (const user of data.users) {
    await db.query(
      `INSERT INTO auth."user" (id, name, email, "emailVerified", image, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, coalesce($6::timestamptz, now()), coalesce($7::timestamptz, now()))`,
      [
        user.id,
        displayName(user),
        user.email,
        user.email_confirmed_at !== null && user.email_confirmed_at !== undefined,
        user.image ?? null,
        user.created_at,
        user.updated_at,
      ]
    )
    if (typeof user.encrypted_password === "string" && user.encrypted_password.startsWith("$2")) {
      // Better Auth's credential account; the bcrypt hash keeps the current password valid.
      await db.query(
        `INSERT INTO auth."account" ("accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         VALUES ($1::text, 'credential', $1::uuid, $2, coalesce($3::timestamptz, now()), now())`,
        [user.id, user.encrypted_password, user.created_at]
      )
      credentials++
    }
  }

  let google = 0
  for (const identity of data.identities) {
    if (identity.provider !== "google") continue
    await db.query(
      `INSERT INTO auth."account" ("accountId", "providerId", "userId", scope, "createdAt", "updatedAt")
       VALUES ($1, 'google', $2, 'openid,email,profile', coalesce($3::timestamptz, now()), now())`,
      [identity.provider_id, identity.user_id, identity.created_at]
    )
    google++
  }

  await insertRows(db, "vehicles", data.vehicles)
  await insertRows(db, "maintenance_records", data.maintenance_records)
  await insertRows(db, "scheduled_services", data.scheduled_services)
  for (const [table, rows] of [
    ["maintenance_operations", data.maintenance_operations],
    ["data_operations", data.data_operations],
  ] as const) {
    for (const row of rows) {
      await db.query(
        `INSERT INTO keepel_private.${table} (user_id, operation_id, request, result) VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
        [row.user_id, row.operation_id, JSON.stringify(row.request), JSON.stringify(row.result)]
      )
    }
  }

  const counted = await db.query<ImportCounts>(`SELECT
    (SELECT count(*)::int FROM auth."user") AS users,
    (SELECT count(*)::int FROM auth."account" WHERE "providerId" = 'credential') AS credentials,
    (SELECT count(*)::int FROM auth."account" WHERE "providerId" = 'google') AS google,
    (SELECT count(*)::int FROM public.vehicles) AS vehicles,
    (SELECT count(*)::int FROM public.maintenance_records) AS maintenance_records,
    (SELECT count(*)::int FROM public.scheduled_services) AS scheduled_services,
    ((SELECT count(*) FROM keepel_private.maintenance_operations) + (SELECT count(*) FROM keepel_private.data_operations))::int AS receipts`)
  const counts = counted.rows[0]
  const expected: ImportCounts = {
    users: data.users.length,
    credentials,
    google,
    vehicles: data.vehicles.length,
    maintenance_records: data.maintenance_records.length,
    scheduled_services: data.scheduled_services.length,
    receipts: data.maintenance_operations.length + data.data_operations.length,
  }
  if (JSON.stringify(counts) !== JSON.stringify(expected)) {
    throw new Error(`Imported counts differ from the export: ${JSON.stringify({ expected, counts })}`)
  }
  return expected
}

async function main(path: string | undefined) {
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url || !path)
    throw new Error("Usage: MIGRATION_DATABASE_URL=… bun scripts/import-supabase-export.ts <export.json>")
  const data = parseExport(JSON.parse(readFileSync(path, "utf8")))
  const client = new Client({ connectionString: url })
  await client.connect()
  try {
    await client.query("BEGIN")
    const counts = await importSupabaseExport(client, data)
    await client.query("COMMIT")
    console.log("Imported:", counts)
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    await client.end()
  }
}

if (import.meta.main) {
  main(process.argv[2]).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
