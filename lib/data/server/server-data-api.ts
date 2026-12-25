import { DataApiUnavailableError, type DataApi } from "@/lib/data/data-api-client"
import { CONFIRMED_REJECTION_CODE, dataApiRequestSchema, type DataApiRequest } from "@/lib/data/data-api-contract"

/** The SQLSTATE of an error that proves the transaction rolled back, or `null` when nothing is proved. */
export function confirmedRejectionCode(error: unknown): string | null {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    CONFIRMED_REJECTION_CODE.test(error.code)
    ? error.code
    : null
}

/**
 * The Data API for code that already runs on the server, with the same outcomes as the browser client: data, a proved
 * rejection, or a throw when the outcome is unknown. `run` is bound to one verified account.
 */
export function createServerDataApi(run: (request: DataApiRequest) => Promise<unknown>): DataApi {
  return {
    async call(op, args) {
      const request = dataApiRequestSchema.safeParse({ op, args })
      // Nothing ran, so an invalid request is a confirmed rejection (invalid_parameter_value).
      if (!request.success) return { data: null, error: { code: "22023" } }
      try {
        return { data: (await run(request.data)) ?? null, error: null }
      } catch (error) {
        const code = confirmedRejectionCode(error)
        if (code) return { data: null, error: { code } }
        throw new DataApiUnavailableError(null)
      }
    },
  }
}
