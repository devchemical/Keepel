import { randomUUID } from "node:crypto"
import type { McpServer } from "@modelcontextprotocol/server"
import type { ZodType, ZodTypeDef } from "zod"
import { z } from "zod4"
import type { DataApi } from "@/lib/data/data-api-client"
import { dataCommandSchema, executeDataCommand, queryDataOperation } from "@/lib/data/data-command"
import {
  maintenanceCommandSchema,
  maintenanceReceiptSchema,
  maintenanceRpcArgs,
  readMaintenanceReceipt,
  scheduledSchema,
  type MaintenanceCommand,
  type MaintenanceReceipt,
} from "@/lib/data/maintenance-command"
import {
  readVehicleMileageReceipt,
  type VehicleMileageArgs,
  type VehicleMileageReceipt,
} from "@/lib/data/vehicle-mileage-command"
import { answer, ToolRefusal, type ToolContext } from "./tool-context"
import { costInput, dayInput, mileageInput, operationIdInput, typeInput, uuidInput } from "./tool-input"
import { describeForecast, describeMaintenance, describeVehicle } from "./tool-output"

/** They only add: nothing that exists is replaced or removed. */
const ADDS = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
/** The earlier value is lost, so clients may ask first. */
const REPLACES = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }

const textInput = z.string().max(2000).nullish()

/** `already_saved`: an earlier call with this operation id had saved it, and this one saved nothing. */
type WriteOutcome<T> = { status: "saved" | "already_saved"; saved: T } | { status: "unknown" } | { status: "rejected" }

/** The schemas of the application have the last word on what the agent sent. */
function parseCommand<T>(schema: ZodType<T, ZodTypeDef, unknown>, value: unknown): T {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  const issues = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`)
  throw new ToolRefusal(`No se ha guardado nada. Datos no válidos: ${issues.join("; ")}`)
}

function requireSaved<T>(outcome: WriteOutcome<T>, operationId: string, rejection: string) {
  if (outcome.status === "rejected") throw new ToolRefusal(`No se ha guardado nada. ${rejection}`)
  if (outcome.status === "unknown")
    throw new ToolRefusal(
      `No se sabe si se ha guardado. Repite la llamada con los mismos datos y con operation_id "${operationId}": si ya estaba guardado, no se duplicará.`
    )
  return {
    status: outcome.status,
    ...(outcome.status === "already_saved" && {
      note: "Esta operación ya se había guardado, con los datos que ves aquí. Esta llamada no ha guardado nada nuevo.",
    }),
    operation_id: operationId,
    saved: outcome.saved,
  }
}

async function recordMaintenance(
  api: DataApi,
  userId: string,
  command: MaintenanceCommand,
  isRepeat: boolean
): Promise<WriteOutcome<MaintenanceReceipt>> {
  try {
    const { data, error } = await api.call("create_maintenance_batch", maintenanceRpcArgs(command))
    const receipt = !error && readMaintenanceReceipt(data, command, userId)
    if (receipt) return { status: "saved", saved: receipt }
    if (!error) return { status: "unknown" }
    if (!isRepeat) return { status: "rejected" }
    // The day is part of the identity of the operation, so the same call after midnight is rejected even though the
    // first one was saved. Its receipt tells.
    const earlier = await api.call("get_maintenance_batch_operation", { p_operation_id: command.operationId })
    if (earlier.error) return { status: "unknown" }
    if (earlier.data === null) return { status: "rejected" }
    const saved = maintenanceReceiptSchema.safeParse(earlier.data)
    return saved.success ? { status: "already_saved", saved: saved.data } : { status: "unknown" }
  } catch {
    return { status: "unknown" }
  }
}

async function setVehicleMileage(
  api: DataApi,
  userId: string,
  args: VehicleMileageArgs,
  isRepeat: boolean
): Promise<WriteOutcome<VehicleMileageReceipt>> {
  try {
    const { data, error } = await api.call("set_vehicle_mileage", args)
    if (!error) {
      const receipt = readVehicleMileageReceipt(data, args.p_operation_id, userId)
      return receipt ? { status: "saved", saved: receipt } : { status: "unknown" }
    }
    if (!isRepeat) return { status: "rejected" }
    // Rejected with an id of its own: that operation may have been saved with other data.
    const earlier = await api.call("get_data_operation", { p_operation_id: args.p_operation_id })
    if (earlier.error) return { status: "unknown" }
    const saved = readVehicleMileageReceipt(earlier.data, args.p_operation_id, userId)
    return saved ? { status: "already_saved", saved } : { status: "rejected" }
  } catch {
    return { status: "unknown" }
  }
}

export function registerWriteTools(server: McpServer, { api, userId, today }: ToolContext) {
  server.registerTool(
    "registrar_mantenimiento",
    {
      title: "Registrar mantenimiento",
      description:
        "Guarda un mantenimiento ya realizado: una visita con uno o varios trabajos. Si el kilometraje es mayor que el del vehículo, lo actualiza. Si completa una previsión pendiente, indícalo en completion para que deje de estarlo. Confirma con la persona los datos que no te haya dado; no los inventes. Lo que está por hacer va en programar_prevision.",
      inputSchema: z.strictObject({
        vehicle_id: uuidInput,
        service_date: dayInput.describe("Día en que se hizo, AAAA-MM-DD. No puede ser futuro."),
        mileage: mileageInput.nullish().describe("Kilómetros del vehículo ese día."),
        notes: textInput.describe("Notas de toda la visita: taller, garantía…"),
        services: z
          .array(
            z.strictObject({
              type: typeInput,
              description: textInput,
              cost: costInput.nullish().describe("Euros, con dos decimales como máximo."),
            })
          )
          .min(1)
          .max(100)
          .describe("Los trabajos, cada uno con su coste. No repitas el total de la visita en cada uno."),
        completion: z
          .strictObject({
            scheduled_service_id: uuidInput.describe("El id de la previsión, de ver_previsiones."),
            service_index: z.number().int().min(0).describe("Qué trabajo de services la completa. El primero es 0."),
          })
          .nullish(),
        operation_id: operationIdInput,
      }),
      annotations: ADDS,
    },
    ({ vehicle_id, service_date, mileage, notes, services, completion, operation_id }) =>
      answer(async () => {
        if (service_date > today)
          throw new ToolRefusal(
            `No se ha guardado nada. ${service_date} es futuro: hoy es ${today}. Si está por hacer, usa programar_prevision.`
          )
        const command = parseCommand(maintenanceCommandSchema, {
          operationId: operation_id ?? randomUUID(),
          vehicleId: vehicle_id,
          today,
          batch: { service_date, mileage, notes, services },
          completion,
        })
        const { saved, ...result } = requireSaved(
          await recordMaintenance(api, userId, command, Boolean(operation_id)),
          command.operationId,
          completion
            ? "Comprueba que el vehículo es de la cuenta y que la previsión es suya y sigue pendiente."
            : "Comprueba que el vehículo es de la cuenta."
        )
        return {
          ...result,
          maintenance: saved.records.map(describeMaintenance),
          vehicle: describeVehicle(saved.vehicle),
          completed_forecast: saved.scheduled_service && describeForecast(saved.scheduled_service),
        }
      })
  )

  server.registerTool(
    "programar_prevision",
    {
      title: "Programar previsión",
      description:
        "Crea una previsión: un mantenimiento por hacer, para una fecha, un kilometraje o ambos. Mira antes ver_previsiones para no repetir una que ya exista.",
      inputSchema: z.strictObject({
        vehicle_id: uuidInput,
        type: typeInput,
        scheduled_date: dayInput.nullish().describe("AAAA-MM-DD."),
        scheduled_mileage: mileageInput.nullish().describe("Kilometraje del vehículo al que toca, no los que faltan."),
        description: textInput,
        notes: textInput,
        operation_id: operationIdInput,
      }),
      annotations: ADDS,
    },
    ({ vehicle_id, type, scheduled_date, scheduled_mileage, description, notes, operation_id }) =>
      answer(async () => {
        if (!scheduled_date && (scheduled_mileage ?? null) === null)
          throw new ToolRefusal("No se ha guardado nada. Indica una fecha, un kilometraje o ambos.")
        const operationId = operation_id ?? randomUUID()
        const command = parseCommand(dataCommandSchema, {
          action: "schedule.create",
          operationId,
          // The id is part of the identity of the operation: a repeated call must send the same one.
          id: operationId,
          values: {
            vehicle_id,
            type,
            scheduled_date: scheduled_date ?? null,
            scheduled_mileage: scheduled_mileage ?? null,
            description: description ?? null,
            notes: notes ?? null,
          },
        })
        const outcome = await executeDataCommand(api, userId, command)
        // Rejected with an id of its own: that operation may have been saved with other data.
        const earlier =
          outcome.status === "rejected" && operation_id ? await queryDataOperation(api, userId, command) : null
        const { saved, ...result } = requireSaved(
          outcome.status === "success"
            ? { status: "saved", saved: outcome.receipt.row }
            : earlier?.status === "success"
              ? { status: "already_saved", saved: earlier.receipt.row }
              : { status: outcome.status },
          operationId,
          "Comprueba que el vehículo es de la cuenta."
        )
        return { ...result, forecast: describeForecast(scheduledSchema.parse(saved)) }
      })
  )

  server.registerTool(
    "actualizar_kilometraje",
    {
      title: "Actualizar kilometraje",
      description:
        "Cambia el kilometraje actual de un vehículo, y nada más de él. Úsala cuando la persona diga lo que marca el cuadro o corrija un dato; si es por un mantenimiento, basta con el mileage de registrar_mantenimiento. Un cuadro no retrocede: si el nuevo es menor que el actual, confírmalo antes. Puede hacer que venza una previsión por kilometraje: después, mira ver_previsiones.",
      inputSchema: z.strictObject({
        vehicle_id: uuidInput,
        mileage: mileageInput.describe(
          "Kilómetros totales que marca el cuadro, no los recorridos desde la última vez."
        ),
        operation_id: operationIdInput,
      }),
      annotations: REPLACES,
    },
    ({ vehicle_id, mileage, operation_id }) =>
      answer(async () => {
        const operationId = operation_id ?? randomUUID()
        const { saved, ...result } = requireSaved(
          await setVehicleMileage(
            api,
            userId,
            { p_operation_id: operationId, p_vehicle_id: vehicle_id, p_mileage: mileage },
            Boolean(operation_id)
          ),
          operationId,
          "Comprueba que el vehículo es de la cuenta."
        )
        return { ...result, vehicle: describeVehicle(saved.row), previous_mileage: saved.previous_mileage }
      })
  )
}
