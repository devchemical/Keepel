import { z } from "zod4"
import { MAINTENANCE_TYPES, type MaintenanceType } from "@/lib/data/maintenance-types"

// The MCP SDK needs Zod 4, so the inputs are declared with it. They tell the agent what to send; the Zod 3 schemas of
// the application still decide what is saved (ADR 0007). `strictObject` everywhere: a misspelt field must fail, because
// dropping it would save less than the agent believes.

export const uuidInput = z.uuid()
export const dayInput = z.iso.date()
export const mileageInput = z.number().int().min(0).max(2_147_483_647)
/** Not `multipleOf`: clients that check it with floating point refuse costs such as 89.9. */
export const costInput = z
  .number()
  .min(0)
  .max(99_999_999.99)
  .refine((cost) => Number(cost.toFixed(2)) === cost, "Dos decimales como máximo")
export const typeInput = z
  .enum(MAINTENANCE_TYPES.map((type) => type.value) as [MaintenanceType, ...MaintenanceType[]])
  .describe(`Tipo de mantenimiento: ${MAINTENANCE_TYPES.map((type) => `${type.value} = ${type.label}`).join("; ")}.`)
export const operationIdInput = uuidInput
  .nullish()
  .describe(
    "Solo para repetir una llamada cuyo resultado quedó sin confirmar: el operation_id que devolvió. No lo inventes."
  )
