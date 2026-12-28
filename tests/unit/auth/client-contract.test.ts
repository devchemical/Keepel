import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "bun:test"

const projectRoot = process.cwd()
const sourceRoots = ["app", "components", "contexts", "hooks", "lib"]

function collectTypeScriptSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)

    if (entry.isDirectory()) {
      return collectTypeScriptSources(path)
    }

    return entry.name.endsWith(".ts") || entry.name.endsWith(".tsx") ? [path] : []
  })
}

function readApplicationSources() {
  return sourceRoots.flatMap((root) => collectTypeScriptSources(join(projectRoot, root)))
}

describe("client authentication contract", () => {
  it("retires the legacy browser authentication entry points", () => {
    const retiredPaths = [
      "app/api/auth/signout/route.ts",
      "contexts/AuthContext.tsx",
      "hooks/useAuth.ts",
      "hooks/useDashboardData.tsx",
      "hooks/useSupabase.ts",
      "lib/auth/authManager.ts",
      "lib/supabase/client.ts",
      "lib/supabase/server.ts",
      "contexts/SupabaseContext.tsx",
    ]

    expect(retiredPaths.filter((path) => existsSync(join(projectRoot, path)))).toEqual([])
  })

  it("keeps a single browser data client that never handles credentials", () => {
    const sources = readApplicationSources()
    expect(sources.filter((path) => /createBrowserClient|@supabase\//.test(readFileSync(path, "utf8")))).toEqual([])

    const dataClientOwners = sources
      .filter((path) => /\bcreateDataApi\b(?!Handler)/.test(readFileSync(path, "utf8")))
      .map((path) => relative(projectRoot, path))
      .filter((path) => path !== "lib/data/data-api-client.ts")
    expect(dataClientOwners).toEqual(["contexts/DataApiContext.tsx"])

    const dataClientSource = readFileSync(join(projectRoot, "lib/data/data-api-client.ts"), "utf8")
    expect(dataClientSource).not.toMatch(/document\.cookie|localStorage|sessionStorage|authorization|userId/i)
  })

  it("has no client caller for the retired sign-out endpoint", () => {
    const callers = readApplicationSources()
      .filter((path) => readFileSync(path, "utf8").includes("/api/auth/signout"))
      .map((path) => relative(projectRoot, path))

    expect(callers).toEqual([])
  })
})
