/** Local-only connection settings of the disposable test Postgres (no runtime dependencies). */
export const TEST_CONTAINER = "keepel-test-pg"
export const TEST_PORT = 57452
export const TEST_OWNER = "keepel_owner"
export const TEST_OWNER_PASSWORD = "local-test-owner"
export const TEST_APP_PASSWORD = "local-test-app"
export const TEMPLATE_DATABASE = "keepel_test_template"
export const E2E_DATABASE = "keepel_e2e"

const url = (user: string, password: string, database: string) =>
  `postgres://${user}:${password}@127.0.0.1:${TEST_PORT}/${database}`

export const ownerUrl = (database: string) => url(TEST_OWNER, TEST_OWNER_PASSWORD, database)
export const appUrl = (database: string) => url("keepel_app", TEST_APP_PASSWORD, database)
export const E2E_DATABASE_URL = appUrl(E2E_DATABASE)
