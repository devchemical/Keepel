import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test"
import { hashPersonalToken } from "../../lib/auth/personal-token-secret"
import { createPersonalTokenStore, type PersonalTokenStore } from "../../lib/auth/personal-token-store"
import { createAccount, createTestDatabase, type TestAccount, type TestDatabase } from "./support"

let database: TestDatabase
let store: PersonalTokenStore
let alice: TestAccount
let bob: TestAccount

beforeAll(async () => {
  database = await createTestDatabase()
  store = createPersonalTokenStore(database.app)
}, 60_000)
beforeEach(async () => {
  alice = await createAccount(database, "alice")
  bob = await createAccount(database, "bob")
})
afterAll(() => database?.close())

let secrets = 0
async function issue(account: TestAccount, { canWrite = false, name = "Claude" } = {}) {
  const hash = hashPersonalToken(`secret-${secrets++}`)
  const token = await store.create(account.id, { name, canWrite, days: 30 }, hash)
  if (!token) throw new Error("expected a token")
  return { token, hash }
}

async function sqlState(promise: Promise<unknown>) {
  return promise.then(
    () => null,
    (error: { code?: string }) => error.code ?? "no-code"
  )
}

test("a token belongs to the account that created it, with its permission and expiry", async () => {
  const { token, hash } = await issue(alice, { canWrite: true })

  expect(token).toMatchObject({ name: "Claude", canWrite: true, lastUsedAt: null, expired: false })
  expect(Date.parse(token.expiresAt) - Date.parse(token.createdAt)).toBe(30 * 86_400_000)
  expect(await store.find(hash)).toMatchObject({ id: token.id, userId: alice.id, canWrite: true })
  expect(await store.list(alice.id)).toEqual([token])
  expect(await store.list(bob.id)).toEqual([])
})

test("only the hash of the secret is stored", async () => {
  const { hash } = await issue(alice)
  const { rows } = await database.owner.query("SELECT * FROM auth.personal_tokens WHERE user_id = $1", [alice.id])

  expect(rows[0].token_hash).toEqual(hash)
  expect(JSON.stringify(rows)).not.toContain("secret-")
})

test("an expired token is listed as such and authenticates nobody", async () => {
  const { token, hash } = await issue(alice)
  await database.owner.query(
    "UPDATE auth.personal_tokens SET created_at = now() - interval '2 days', expires_at = now() - interval '1 second' WHERE id = $1",
    [token.id]
  )

  expect(await store.find(hash)).toBeNull()
  expect(await store.list(alice.id)).toMatchObject([{ id: token.id, expired: true }])
})

test("an account whose email is not verified cannot use its tokens", async () => {
  const { hash } = await issue(alice)
  await database.owner.query(`UPDATE auth."user" SET "emailVerified" = false WHERE id = $1`, [alice.id])

  expect(await store.find(hash)).toBeNull()
})

test("only its owner revokes a token, and at once", async () => {
  const { token, hash } = await issue(alice)

  await store.revoke(bob.id, token.id)
  expect(await store.find(hash)).not.toBeNull()
  await store.revoke(alice.id, token.id)
  expect(await store.find(hash)).toBeNull()
})

test("an account keeps ten tokens at most, also when they are created at once", async () => {
  const created = await Promise.all(
    Array.from({ length: 14 }, (_, index) =>
      store.create(alice.id, { name: `t${index}`, canWrite: false, days: 30 }, hashPersonalToken(`many-${index}`))
    )
  )

  expect(created.filter(Boolean)).toHaveLength(10)
  expect(await store.list(alice.id)).toHaveLength(10)
  await issue(bob)
})

test("using a token leaves the time, once a minute at most", async () => {
  const { token } = await issue(alice)
  const lastUse = async () => (await store.list(alice.id))[0]?.lastUsedAt

  await store.markUsed(token.id)
  const first = await lastUse()
  expect(first).toEqual(expect.any(String))
  await store.markUsed(token.id)
  expect(await lastUse()).toBe(first)
})

test("saving a password revokes the tokens of that account only", async () => {
  await database.app.query(
    `INSERT INTO auth."account" ("accountId", "providerId", "userId", password, "updatedAt")
     VALUES ($1::text, 'credential', $1::uuid, 'old', now())`,
    [alice.id]
  )
  const { hash } = await issue(alice)
  const other = await issue(bob)

  await database.app.query(`UPDATE auth."account" SET "accessToken" = 'x' WHERE "userId" = $1`, [alice.id])
  expect(await store.find(hash)).not.toBeNull()

  await database.app.query(`UPDATE auth."account" SET password = 'new' WHERE "userId" = $1`, [alice.id])
  expect(await store.find(hash)).toBeNull()
  expect(await store.find(other.hash)).not.toBeNull()
})

test("the first password of an account that entered with Google revokes its tokens too", async () => {
  const { hash } = await issue(alice)
  await database.app.query(
    `INSERT INTO auth."account" ("accountId", "providerId", "userId", password, "updatedAt")
     VALUES ($1::text, 'credential', $1::uuid, 'first', now())`,
    [alice.id]
  )

  expect(await store.find(hash)).toBeNull()
})

test("deleting an account deletes its tokens", async () => {
  await issue(alice)
  await database.owner.query('DELETE FROM auth."user" WHERE id = $1', [alice.id])

  const { rows } = await database.owner.query(
    "SELECT count(*)::int AS n FROM auth.personal_tokens WHERE user_id = $1",
    [alice.id]
  )
  expect(rows[0].n).toBe(0)
})

test("the role of private requests cannot reach tokens, and the application cannot rewrite one", async () => {
  const { token } = await issue(alice)

  expect(await sqlState(alice.sql("SELECT * FROM auth.personal_tokens"))).toBe("42501")
  expect(
    await sqlState(
      database.app.query("UPDATE auth.personal_tokens SET can_write = true, expires_at = 'infinity' WHERE id = $1", [
        token.id,
      ])
    )
  ).toBe("42501")
})
