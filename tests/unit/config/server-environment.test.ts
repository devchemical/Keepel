import { describe, expect, it } from "bun:test"
import { validateServerEnvironment } from "@/lib/config/server-environment.mjs"

const valid = {
  NODE_ENV: "production",
  APP_BASE_URL: "https://keepel.example",
  DATABASE_URL: "postgres://keepel_app:secret@db:5432/keepel",
  BETTER_AUTH_SECRET: "better-auth-secret-that-is-at-least-32-characters",
}

describe("database and authentication server environment", () => {
  it.each([
    ["DATABASE_URL", undefined],
    ["DATABASE_URL", "mysql://elsewhere"],
    ["BETTER_AUTH_SECRET", "too-short"],
  ] as const)("rejects an invalid %s before the application starts", (name, value) => {
    expect(() => validateServerEnvironment({ ...valid, [name]: value })).toThrow(
      "Database and authentication environment is not configured."
    )
  })

  it("never echoes configured values in the error", () => {
    expect(() => validateServerEnvironment({ ...valid, BETTER_AUTH_SECRET: "short-secret" })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("short-secret") })
    )
  })

  it("accepts a complete configuration", () => {
    expect(validateServerEnvironment(valid)).toBeUndefined()
  })

  it("leaves the public origin to the runtime origin resolver", () => {
    expect(validateServerEnvironment({ ...valid, APP_BASE_URL: undefined })).toBeUndefined()
  })
})
