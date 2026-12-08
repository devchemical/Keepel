/**
 * Database suite helpers. `bun run test:db` starts the throwaway container (tests/support/test-postgres)
 * and every test file gets its own database cloned from the migrated template.
 */
import { randomUUID } from "node:crypto"
import { Pool } from "pg"
import { createDataApi, type DataApi } from "../../lib/data/data-api-client"
import type { DataApiArgs, DataApiOperation, DataApiRequest } from "../../lib/data/data-api-contract"
import { createDataApiHandler } from "../../lib/data/server/data-api-handler"
import { runDataOperation } from "../../lib/data/server/data-operations"
import { withUserTransaction, type Queryable } from "../../lib/db/user-transaction"
import type { CurrentUser, UserId } from "../../lib/auth/contracts"
import { appUrl, cloneTemplate, dropDatabase, ownerUrl } from "../support/test-postgres"

const ORIGIN = "http://keepel.test"

export function assertDatabaseTest() {
  if (process.env.KEEPEL_DB_TEST !== "1") throw new Error("Run through bun run test:db")
}

export interface TestDatabase {
  name: string
  /** Owner connection for arranging state and asserting it, bypassing RLS. */
  owner: Pool
  /** The application role, exactly as the server connects. */
  app: Pool
  close(): Promise<void>
}

export async function createTestDatabase(): Promise<TestDatabase> {
  assertDatabaseTest()
  const name = `keepel_test_${randomUUID().replaceAll("-", "")}`
  await cloneTemplate(name)
  const owner = new Pool({ connectionString: ownerUrl(name), max: 4 })
  const app = new Pool({ connectionString: appUrl(name), max: 8 })
  return {
    name,
    owner,
    app,
    async close() {
      await Promise.all([owner.end(), app.end()])
      await dropDatabase(name)
    },
  }
}

export interface TestAccount {
  id: string
  /** The browser client wired in-process to the real route handler, transaction and SQL. */
  api: DataApi
  /** Raw SQL as this account through `withUserTransaction` (role `authenticated`). */
  sql<Row extends Record<string, unknown>>(text: string, values?: unknown[]): Promise<Row[]>
  run(request: DataApiRequest): Promise<unknown>
}

export async function createAccount(database: TestDatabase, label: string): Promise<TestAccount> {
  const result = await database.owner.query<{ id: string }>(
    `INSERT INTO auth."user"(name, email, "emailVerified") VALUES ($1, $2, true) RETURNING id`,
    [label, `${label}-${randomUUID()}@example.test`]
  )
  const id = result.rows[0]?.id
  if (!id) throw new Error("account setup failed")
  const user: CurrentUser = { id: id as UserId, email: null, displayName: label }
  const run = (request: DataApiRequest) =>
    withUserTransaction(database.app, id, (db: Queryable) => runDataOperation(db, request))
  const handler = createDataApiHandler({
    getCurrentUser: async () => user,
    run: (userId, request) => withUserTransaction(database.app, userId, (db) => runDataOperation(db, request)),
    getAppOrigin: () => ORIGIN,
  })
  const api = createDataApi(async (input, init) => handler(new Request(new URL(String(input), ORIGIN), init)))
  return {
    id,
    api,
    run,
    async sql<Row extends Record<string, unknown>>(text: string, values?: unknown[]) {
      return withUserTransaction(database.app, id, async (db) => (await db.query(text, values)).rows as Row[])
    },
  }
}

/** Calls an operation through the Data API and returns the raw `{ data, error }` result. */
/** The first receipt record's id, failing loudly when the batch produced none. */
export function firstRecordId(receipt: unknown): string {
  const id = (receipt as { records?: { id?: string }[] } | null)?.records?.[0]?.id
  if (!id) throw new Error("expected a maintenance receipt")
  return id
}

export function rpc<Op extends DataApiOperation>(account: TestAccount, op: Op, args: DataApiArgs<Op>) {
  return account.api.call(op, args)
}
