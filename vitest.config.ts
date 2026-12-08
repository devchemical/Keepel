import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

const projectRoot = fileURLToPath(new URL(".", import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      "@": projectRoot,
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // The database suite needs the disposable container started by `bun run test:db`.
    exclude: process.env.KEEPEL_DB_TEST === "1" ? [] : ["tests/db/**"],
    testTimeout: process.env.KEEPEL_DB_TEST === "1" ? 30_000 : 5_000,
  },
})
