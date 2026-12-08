import {
  CONFIRMED_REJECTION_CODE,
  DATA_API_PATH,
  DATA_API_TIMEOUT_MS,
  type DataApiArgs,
  type DataApiOperation,
  type DataApiResult,
} from "./data-api-contract"

export interface DataApi {
  /**
   * Resolves with data, or with an error only when the server proved a rollback. Rejects when the
   * outcome is unknown: transport loss, timeout, an expired session or an unavailable server.
   */
  call<Op extends DataApiOperation>(op: Op, args: DataApiArgs<Op>, signal?: AbortSignal): Promise<DataApiResult>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export class DataApiUnavailableError extends Error {
  constructor(readonly status: number | null) {
    super("Data API outcome unknown")
    this.name = "DataApiUnavailableError"
  }
}

export function createDataApi(fetchImpl: typeof fetch = (...args) => fetch(...args)): DataApi {
  return {
    async call(op, args, signal = AbortSignal.timeout(DATA_API_TIMEOUT_MS)) {
      const response = await fetchImpl(DATA_API_PATH, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ op, args }),
        credentials: "same-origin",
        cache: "no-store",
        signal,
      })
      const body: unknown = await response.json().catch(() => null)
      if (response.status === 200 && isRecord(body) && "data" in body) return { data: body.data, error: null }
      if (
        response.status === 422 &&
        isRecord(body) &&
        isRecord(body.error) &&
        typeof body.error.code === "string" &&
        CONFIRMED_REJECTION_CODE.test(body.error.code)
      ) {
        return { data: null, error: { code: body.error.code } }
      }
      throw new DataApiUnavailableError(response.status)
    },
  }
}
