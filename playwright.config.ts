import { defineConfig, devices } from "@playwright/test"
import { APP_URL, CONTROLLED_SERVICES_URL } from "./tests/e2e/support/controlled-services-config"
import { E2E_DATABASE_URL } from "./tests/support/test-postgres-config"

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: APP_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      // Starts the disposable Postgres container (Docker), migrates and seeds the e2e database.
      command: "bun tests/e2e/support/controlled-services.ts",
      url: `${CONTROLLED_SERVICES_URL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: "bun run dev --hostname 127.0.0.1 --port 3100",
      url: APP_URL,
      reuseExistingServer: !process.env.CI,
      env: {
        DATABASE_URL: E2E_DATABASE_URL,
        BETTER_AUTH_SECRET: "e2e-better-auth-secret-that-is-long-enough",
        GOOGLE_CLIENT_ID: "e2e-google-client",
        GOOGLE_CLIENT_SECRET: "e2e-google-secret",
        APP_BASE_URL: APP_URL,
        KEEPEL_PERSONAL_TOKEN_EMAILS: "driver@keepel.test",
        UPSTASH_REDIS_REST_URL: CONTROLLED_SERVICES_URL,
        UPSTASH_REDIS_REST_TOKEN: "e2e-redis-token",
        KEEPEL_RATE_LIMIT_HMAC_SECRET: "e2e-rate-limit-secret-that-is-long-enough",
        KEEPEL_CONSENT_SIGNING_SECRET: "e2e-consent-secret-that-is-long-enough",
        OPENPANEL_API_URL: CONTROLLED_SERVICES_URL,
        OPENPANEL_SERVER_CLIENT_ID: "e2e-openpanel-writer",
        OPENPANEL_SERVER_CLIENT_SECRET: "e2e-openpanel-secret",
      },
    },
  ],
})
