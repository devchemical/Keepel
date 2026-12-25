import { z } from "zod"
import { calendarDaySchema } from "./maintenance-validation"

/**
 * The browser's only route to private data (ADR 0005). Every operation runs on the server in one
 * transaction as the verified account; the browser never supplies an account identity.
 */
export const DATA_API_PATH = "/api/data"
export const DATA_API_TIMEOUT_MS = 15000
export const HISTORY_LIMIT_MAX = 101

const uuid = z.string().uuid()
const operationId = z.object({ p_operation_id: uuid }).strict()

export const dataApiRequestSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("snapshot"), args: z.object({}).strict() }).strict(),
  z
    .object({
      op: z.literal("history"),
      args: z
        .object({
          vehicleId: uuid.optional(),
          type: z.string().min(1).max(100).optional(),
          cursor: z.object({ service_date: calendarDaySchema, id: uuid }).strict().optional(),
          limit: z.number().int().min(1).max(HISTORY_LIMIT_MAX),
        })
        .strict(),
    })
    .strict(),
  z.object({ op: z.literal("maintenance_summary"), args: z.object({ vehicleId: uuid }).strict() }).strict(),
  z.object({ op: z.literal("completed_forecast"), args: z.object({ recordId: uuid }).strict() }).strict(),
  z
    .object({
      op: z.literal("mutate_data"),
      args: z
        .object({ p_operation_id: uuid, p_action: z.string(), p_id: uuid, p_values: z.record(z.string(), z.unknown()) })
        .strict(),
    })
    .strict(),
  z.object({ op: z.literal("get_data_operation"), args: operationId }).strict(),
  z
    .object({
      op: z.literal("set_vehicle_mileage"),
      args: z
        .object({ p_operation_id: uuid, p_vehicle_id: uuid, p_mileage: z.number().int().min(0).max(2_147_483_647) })
        .strict(),
    })
    .strict(),
  z
    .object({
      op: z.literal("create_maintenance_batch"),
      args: z
        .object({
          p_operation_id: uuid,
          p_vehicle_id: uuid,
          p_today: z.string(),
          p_batch: z.unknown(),
          p_completion: z.unknown().optional(),
        })
        .strict(),
    })
    .strict(),
  z.object({ op: z.literal("get_maintenance_batch_operation"), args: operationId }).strict(),
])

export type DataApiRequest = z.infer<typeof dataApiRequestSchema>
export type DataApiOperation = DataApiRequest["op"]
export type DataApiArgs<Op extends DataApiOperation> = Extract<DataApiRequest, { op: Op }>["args"]

/** A database refusal that proves the transaction rolled back. */
export interface DataApiError {
  code: string
}

export type DataApiResult = { data: unknown; error: null } | { data: null; error: DataApiError }

/** SQLSTATE classes that prove a rollback: data exceptions, integrity, privilege and raised errors. */
export const CONFIRMED_REJECTION_CODE = /^(22|23|42501|P0001)/
