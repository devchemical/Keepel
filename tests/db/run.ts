/* eslint-disable no-console -- Command-line tool output. */
/**
 * bun run test:db [vitest args]  — starts (or reuses) the disposable test container, runs tests/db.
 * bun run test:db:stop            — removes the container and its anonymous volume.
 */
import { spawnSync } from "node:child_process"
import { Client } from "pg"
import { ownerUrl, prepareTemplate, TEST_CONTAINER, TEST_PORT } from "./support"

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

async function main(command: string | undefined) {
  if (command === "stop") {
    docker("rm", "-f", "-v", TEST_CONTAINER)
    process.stdout.write(`Removed ${TEST_CONTAINER}\n`)
  } else {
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
        "POSTGRES_USER=keepel_owner",
        "-e",
        "POSTGRES_PASSWORD=local-test-owner",
        "-p",
        `127.0.0.1:${TEST_PORT}:5432`,
        "postgres:17"
      )
      if (started.status !== 0) throw new Error(`Could not start ${TEST_CONTAINER}: ${started.stderr}`)
    }
    await waitForDatabase()
    process.env.KEEPEL_DB_TEST = "1"
    await prepareTemplate()
    const result = spawnSync(
      "bun",
      ["run", "test", "--", ...(process.argv.length > 2 ? process.argv.slice(2) : ["tests/db"])],
      {
        stdio: "inherit",
        env: { ...process.env, KEEPEL_DB_TEST: "1" },
      }
    )
    process.exitCode = result.status ?? 1
  }
}

main(process.argv[2]).catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
