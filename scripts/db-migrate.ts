/* eslint-disable no-console -- Command-line tool output. */
/**
 * Applies db/migrations/*.sql in lexical order, once each, as the database owner.
 * Usage: MIGRATION_DATABASE_URL=postgres://owner:…@host/db bun scripts/db-migrate.ts
 * The application role (DATABASE_URL) never runs DDL.
 */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { Client } from "pg"

const MIGRATIONS_DIR = join(import.meta.dirname, "..", "db", "migrations")

export async function migrate(connectionString: string, log: (line: string) => void = console.log) {
  const client = new Client({ connectionString })
  await client.connect()
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('keepel.schema_migrations'))")
    await client.query(`CREATE TABLE IF NOT EXISTS public.schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`)
    const applied = new Set(
      (await client.query<{ name: string }>("SELECT name FROM public.schema_migrations")).rows.map((row) => row.name)
    )
    const pending = readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith(".sql") && !applied.has(name))
      .toSorted()
    for (const name of pending) {
      await client.query("BEGIN")
      try {
        await client.query(readFileSync(join(MIGRATIONS_DIR, name), "utf8"))
        await client.query("INSERT INTO public.schema_migrations(name) VALUES ($1)", [name])
        await client.query("COMMIT")
        log(`applied ${name}`)
      } catch (error) {
        await client.query("ROLLBACK")
        throw new Error(`Migration ${name} failed`, { cause: error })
      }
    }
    if (!pending.length) log("database is up to date")
  } finally {
    await client.end()
  }
}

if (import.meta.main) {
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) {
    console.error("MIGRATION_DATABASE_URL is required (owner connection string)")
    process.exit(1)
  }
  migrate(url).catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
}
