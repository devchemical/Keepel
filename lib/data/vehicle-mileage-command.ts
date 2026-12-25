import { z } from "zod"
import type { DataApiArgs } from "./data-api-contract"
import { vehicleSchema } from "./maintenance-command"

export type VehicleMileageArgs = DataApiArgs<"set_vehicle_mileage">

const vehicleMileageReceiptSchema = z.object({
  operation_id: z.string().uuid(),
  action: z.literal("vehicle.set_mileage"),
  row: vehicleSchema,
  previous_mileage: z.number().int().nonnegative().nullable(),
})
export type VehicleMileageReceipt = z.output<typeof vehicleMileageReceiptSchema>

/** The receipt of this operation, or `null`. What it saved is in it: a repeated call may have asked for something else. */
export function readVehicleMileageReceipt(
  value: unknown,
  operationId: string,
  userId: string
): VehicleMileageReceipt | null {
  const { success, data } = vehicleMileageReceiptSchema.safeParse(value)
  return success && data.operation_id === operationId && data.row.user_id === userId ? data : null
}
