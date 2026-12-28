import { mock } from "bun:test"

// `server-only` throws outside React's server build, which is where `bun test` runs.
mock.module("server-only", () => ({}))
