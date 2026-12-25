import type { Pool } from "pg"
import { PERSONAL_TOKEN_LIMIT, type PersonalToken } from "./personal-token"

export interface NewPersonalToken {
  name: string
  canWrite: boolean
  days: number
}

export interface PersonalTokenOwner {
  id: string
  userId: string
  email: string
  canWrite: boolean
}

interface PersonalTokenRow {
  id: string
  name: string
  can_write: boolean
  created_at: Date
  expires_at: Date
  last_used_at: Date | null
  expired: boolean
}

const FIELDS = "id, name, can_write, created_at, expires_at, last_used_at, expires_at <= now() AS expired"

function toPersonalToken(row: PersonalTokenRow): PersonalToken {
  return {
    id: row.id,
    name: row.name,
    canWrite: row.can_write,
    createdAt: row.created_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    lastUsedAt: row.last_used_at?.toISOString() ?? null,
    expired: row.expired,
  }
}

export type PersonalTokenStore = ReturnType<typeof createPersonalTokenStore>

/** The SQL of personal tokens. Callers pass the id of a verified account. */
export function createPersonalTokenStore(pool: Pick<Pool, "connect" | "query">) {
  return {
    async list(userId: string): Promise<PersonalToken[]> {
      const { rows } = await pool.query<PersonalTokenRow>(
        `SELECT ${FIELDS} FROM auth.personal_tokens WHERE user_id = $1 ORDER BY created_at DESC, id`,
        [userId]
      )
      return rows.map(toPersonalToken)
    },

    /** `null` when the account already has as many as it can. */
    async create(userId: string, token: NewPersonalToken, hash: Buffer): Promise<PersonalToken | null> {
      const client = await pool.connect()
      let broken = false
      try {
        await client.query("BEGIN")
        // One at a time for each account, so that the count below is true.
        await client.query('SELECT 1 FROM auth."user" WHERE id = $1 FOR UPDATE', [userId])
        const { rows } = await client.query<PersonalTokenRow>(
          `INSERT INTO auth.personal_tokens (user_id, name, can_write, token_hash, expires_at)
           SELECT $1, $2, $3, $4, now() + $5 * interval '24 hours'
           WHERE (SELECT count(*) FROM auth.personal_tokens WHERE user_id = $1) < $6
           RETURNING ${FIELDS}`,
          [userId, token.name, token.canWrite, hash, token.days, PERSONAL_TOKEN_LIMIT]
        )
        await client.query("COMMIT")
        return rows[0] ? toPersonalToken(rows[0]) : null
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {
          // A connection that cannot roll back must not return to the pool.
          broken = true
        })
        throw error
      } finally {
        client.release(broken)
      }
    },

    async revoke(userId: string, id: string): Promise<void> {
      await pool.query("DELETE FROM auth.personal_tokens WHERE id = $1 AND user_id = $2", [id, userId])
    },

    /** The account behind a token that still works. */
    async find(hash: Buffer): Promise<PersonalTokenOwner | null> {
      const { rows } = await pool.query<PersonalTokenOwner>(
        `SELECT t.id, t.user_id AS "userId", u.email, t.can_write AS "canWrite"
         FROM auth.personal_tokens t JOIN auth."user" u ON u.id = t.user_id
         WHERE t.token_hash = $1 AND t.expires_at > now() AND u."emailVerified"`,
        [hash]
      )
      return rows[0] ?? null
    },

    /** Once a minute is enough for a person to recognise a use, and avoids a write on every request. */
    async markUsed(id: string): Promise<void> {
      await pool.query(
        `UPDATE auth.personal_tokens SET last_used_at = now()
         WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')`,
        [id]
      )
    },
  }
}
