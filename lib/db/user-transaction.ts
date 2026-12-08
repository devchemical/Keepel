import type { Pool, QueryResult, QueryResultRow } from "pg"

export interface Queryable {
  query<Row extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]): Promise<QueryResult<Row>>
}

export const USER_TRANSACTION_TIMEOUT_MS = 15000

/**
 * Runs `work` in one transaction as the `authenticated` role scoped to `userId`, which must come
 * from a verified server session. RLS and the receipt functions read it through `auth.uid()`.
 * Any error rolls the whole transaction back before it propagates.
 */
export async function withUserTransaction<T>(
  pool: Pick<Pool, "connect">,
  userId: string,
  work: (db: Queryable) => Promise<T>
): Promise<T> {
  const client = await pool.connect()
  let broken = false
  try {
    await client.query("BEGIN; SET LOCAL ROLE authenticated")
    await client.query("SELECT set_config('keepel.user_id', $1, true), set_config('statement_timeout', $2, true)", [
      userId,
      String(USER_TRANSACTION_TIMEOUT_MS),
    ])
    const result = await work(client)
    await client.query("COMMIT")
    return result
  } catch (error) {
    try {
      await client.query("ROLLBACK")
    } catch {
      // A connection that cannot roll back must not return to the pool.
      broken = true
    }
    throw error
  } finally {
    client.release(broken)
  }
}
