/**
 * The disposable Postgres container shared by `bun run test:db` and the Playwright suite.
 * Everything here is local-only: fixed throwaway credentials on a loopback port.
 */
import { spawnSync } from "node:child_process"
import { Client } from "pg"
import { migrate } from "../../scripts/db-migrate"
import {
  ownerUrl,
  TEMPLATE_DATABASE,
  TEST_APP_PASSWORD,
  TEST_CONTAINER,
  TEST_OWNER,
  TEST_OWNER_PASSWORD,
  TEST_PORT,
} from "./test-postgres-config"

export { appUrl, ownerUrl, TEMPLATE_DATABASE, TEST_CONTAINER, TEST_PORT } from "./test-postgres-config"

const docker = (...args: string[]) => spawnSync("docker", args, { encoding: "utf8" })

async function waitForDatabase() {
  for (let attempt = 0; attempt < 60; attempt++) {
    const client = new Client({ connectionString: ownerUrl("postgres") })
    try {
      await client.connect()
      await client.query("SELECT 1")
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500))
    } finally {
      await client.end().catch(() => {})
    }
  }
  throw new Error("Test database did not become ready")
}

/** Starts the throwaway container unless it is already running. */
export async function ensureTestContainer() {
  const running = docker("inspect", "-f", "{{.State.Running}}", TEST_CONTAINER).stdout.trim() === "true"
  if (!running) {
    docker("rm", "-f", "-v", TEST_CONTAINER)
    const started = docker(
      "run",
      "-d",
      "--rm",
      "--name",
      TEST_CONTAINER,
      "-e",
      `POSTGRES_USER=${TEST_OWNER}`,
      "-e",
      `POSTGRES_PASSWORD=${TEST_OWNER_PASSWORD}`,
      "-p",
      `127.0.0.1:${TEST_PORT}:5432`,
      "postgres:17"
    )
    if (started.status !== 0) throw new Error(`Could not start ${TEST_CONTAINER}: ${started.stderr}`)
  }
  await waitForDatabase()
}

export function removeTestContainer() {
  docker("rm", "-f", "-v", TEST_CONTAINER)
}

async function admin<T>(work: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: ownerUrl("postgres") })
  await client.connect()
  try {
    return await work(client)
  } finally {
    await client.end()
  }
}

/** Migrates the template every test database is cloned from. */
export async function prepareTemplate() {
  await admin(async (client) => {
    await client.query(`DROP DATABASE IF EXISTS ${TEMPLATE_DATABASE} WITH (FORCE)`)
    await client.query(`CREATE DATABASE ${TEMPLATE_DATABASE}`)
  })
  await migrate(ownerUrl(TEMPLATE_DATABASE), () => {})
  const owner = new Client({ connectionString: ownerUrl(TEMPLATE_DATABASE) })
  await owner.connect()
  try {
    // Roles are cluster-wide; every test database shares the local-only password.
    await owner.query(`ALTER ROLE keepel_app PASSWORD '${TEST_APP_PASSWORD}'`)
  } finally {
    await owner.end()
  }
}

export async function cloneTemplate(name: string) {
  await admin(async (client) => {
    for (let attempt = 0; ; attempt++) {
      try {
        await client.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE_DATABASE}`)
        return
      } catch (error) {
        // Concurrent clones briefly contend for the template.
        if (attempt >= 20 || (error as { code?: string }).code !== "55006") throw error
        await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200))
      }
    }
  })
}

export async function dropDatabase(name: string) {
  await admin((client) => client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`))
}
