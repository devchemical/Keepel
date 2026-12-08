import "server-only"

import { Pool } from "pg"

/**
 * Both pools connect as the unprivileged `keepel_app` role (DATABASE_URL). The auth pool resolves
 * Better Auth's unqualified tables in the `auth` schema; the data pool only reaches application rows
 * through `withUserTransaction`.
 */
const pools = globalThis as typeof globalThis & { keepelDataPool?: Pool; keepelAuthPool?: Pool }

export function getDataPool(): Pool {
  pools.keepelDataPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10 })
  return pools.keepelDataPool
}

export function getAuthPool(): Pool {
  pools.keepelAuthPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    options: "-c search_path=auth",
  })
  return pools.keepelAuthPool
}
