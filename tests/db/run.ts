/* eslint-disable no-console -- Command-line tool output. */
/**
 * bun run test:db [bun test args]  — starts (or reuses) the disposable test container, runs tests/db.
 * bun run test:db:stop            — removes the container and its anonymous volume.
 */
import { spawnSync } from "node:child_process"
import { ensureTestContainer, prepareTemplate, removeTestContainer, TEST_CONTAINER } from "../support/test-postgres"

async function main(command: string | undefined) {
  if (command === "stop") {
    removeTestContainer()
    console.log(`Removed ${TEST_CONTAINER}`)
    return
  }
  await ensureTestContainer()
  await prepareTemplate()
  const result = spawnSync(
    "bun",
    [
      "test",
      "--parallel",
      "--timeout=30000",
      // Replaces the list in bunfig.toml, which leaves tests/db out.
      "--path-ignore-patterns=tests/e2e/**",
      ...(process.argv.length > 2 ? process.argv.slice(2) : ["tests/db"]),
    ],
    {
      stdio: "inherit",
      env: { ...process.env, KEEPEL_DB_TEST: "1" },
    }
  )
  process.exitCode = result.status ?? 1
}

main(process.argv[2]).catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
