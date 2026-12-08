/**
 * Disposable Postgres for the database suite. `bun run test:db` starts a throwaway container,
 * and every test file gets its own freshly migrated database inside it.
 */
import { randomUUID } from "node:crypto"
import { Client, Pool } from "pg"
import { migrate } from "../../scripts/db-migrate"
import { createDataApi, type DataApi } from "../../lib/data/data-api-client"
import type { DataApiArgs, DataApiOperation, DataApiRequest } from "../../lib/data/data-api-contract"
import { createDataApiHandler } from "../../lib/data/server/data-api-handler"
import { runDataOperation } from "../../lib/data/server/data-operations"
import { withUserTransaction, type Queryable } from "../../lib/db/user-transaction"
import type { CurrentUser, UserId } from "../../lib/auth/contracts"

export const TEST_CONTAINER = "keepel-test-pg"
export const TEST_PORT = 57452
const OWNER = "keepel_owner"
const OWNER_PASSWORD = "local-test-owner"
const APP_PASSWORD = "local-test-app"
const ORIGIN = "http://keepel.test"

const url = (user: string, password: string, database: string) =>
  `postgres://${user}:${password}@127.0.0.1:${TEST_PORT}/${database}`

export const ownerUrl = (database: string) => url(OWNER, OWNER_PASSWORD, database)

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

export const TEMPLATE_DATABASE = "keepel_test_template"

/** Run once per suite by run.ts: migrates the template every test database is cloned from. */
export async function prepareTemplate() {
  const admin = new Client({ connectionString: ownerUrl("postgres") })
  await admin.connect()
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${TEMPLATE_DATABASE} WITH (FORCE)`)
    await admin.query(`CREATE DATABASE ${TEMPLATE_DATABASE}`)
  } finally {
    await admin.end()
  }
  await migrate(ownerUrl(TEMPLATE_DATABASE), () => {})
  const owner = new Client({ connectionString: ownerUrl(TEMPLATE_DATABASE) })
  await owner.connect()
  try {
    // Roles are cluster-wide; every test database shares the local-only password.
    await owner.query(`ALTER ROLE keepel_app PASSWORD '${APP_PASSWORD}'`)
  } finally {
    await owner.end()
  }
}

async function cloneTemplate(name: string) {
  const admin = new Client({ connectionString: ownerUrl("postgres") })
  await admin.connect()
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        await admin.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE_DATABASE}`)
        return
      } catch (error) {
        // Concurrent clones briefly contend for the template.
        if (attempt >= 20 || (error as { code?: string }).code !== "55006") throw error
        await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200))
      }
    }
  } finally {
    await admin.end()
  }
}

export async function createTestDatabase(): Promise<TestDatabase> {
  assertDatabaseTest()
  const name = `keepel_test_${randomUUID().replaceAll("-", "")}`
  await cloneTemplate(name)
  const owner = new Pool({ connectionString: ownerUrl(name), max: 4 })
  const app = new Pool({ connectionString: url("keepel_app", APP_PASSWORD, name), max: 8 })
  return {
    name,
    owner,
    app,
    async close() {
      await Promise.all([owner.end(), app.end()])
      const cleanup = new Client({ connectionString: ownerUrl("postgres") })
      await cleanup.connect()
      try {
        await cleanup.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
      } finally {
        await cleanup.end()
      }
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
