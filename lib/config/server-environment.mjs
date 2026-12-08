const MINIMUM_SECRET_LENGTH = 32
const CONFIGURATION_ERROR = "Database and authentication environment is not configured."

/**
 * Fails the build and the server start when Postgres or Better Auth cannot work, so a deployment
 * with missing configuration never replaces a running one. Values are never echoed. APP_BASE_URL
 * stays a runtime requirement of `resolveAppOrigin` so previews can derive their own origin.
 * @param {Record<string, string | undefined>} [environment]
 */
export function validateServerEnvironment(environment = process.env) {
  const databaseUrl = environment.DATABASE_URL ?? ""
  if (
    !/^postgres(ql)?:\/\//.test(databaseUrl) ||
    !environment.BETTER_AUTH_SECRET ||
    environment.BETTER_AUTH_SECRET.length < MINIMUM_SECRET_LENGTH
  ) {
    throw new Error(CONFIGURATION_ERROR)
  }
}
