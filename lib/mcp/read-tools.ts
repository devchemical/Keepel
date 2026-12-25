import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod4"
import { HISTORY_LIMIT_MAX } from "@/lib/data/data-api-contract"
import { scheduledSchema } from "@/lib/data/maintenance-command"
import { HISTORY_PAGE_SIZE, readDataSnapshot, readMaintenanceHistory } from "@/lib/data/queries"
import { selectLaterScheduledServices, selectScheduledServices } from "@/lib/data/scheduled-services"
import { answer, type ToolContext } from "./tool-context"
import { dayInput, typeInput, uuidInput } from "./tool-input"
import { describeForecast, describeMaintenance, describeVehicle } from "./tool-output"

const READS = { readOnlyHint: true, openWorldHint: false }

export function registerReadTools(server: McpServer, { api, today }: ToolContext) {
  server.registerTool(
    "listar_vehiculos",
    {
      title: "Listar vehículos",
      description:
        "Los vehículos de la cuenta, con su id y su kilometraje actual. Úsala primero: las demás herramientas piden el id.",
      inputSchema: z.strictObject({}),
      annotations: READS,
    },
    () => answer(async () => ({ vehicles: (await readDataSnapshot(api)).vehicles.map(describeVehicle) }))
  )

  server.registerTool(
    "buscar_mantenimientos",
    {
      title: "Buscar mantenimientos",
      description:
        "Los mantenimientos realizados, del más reciente al más antiguo. Se pueden filtrar por vehículo y por tipo. Si next_cursor no es null, quedan más: repite la búsqueda con ese cursor antes de sumar o de afirmar que algo no existe. Costes en euros.",
      inputSchema: z.strictObject({
        vehicle_id: uuidInput.nullish().describe("Sin él, busca en todos los vehículos."),
        type: typeInput.nullish(),
        limit: z
          .number()
          .int()
          .min(1)
          .max(HISTORY_LIMIT_MAX - 1)
          .default(HISTORY_PAGE_SIZE),
        cursor: z
          .strictObject({ service_date: dayInput, id: uuidInput })
          .nullish()
          .describe("El next_cursor de la respuesta anterior."),
      }),
      annotations: READS,
    },
    ({ vehicle_id, type, limit, cursor }) =>
      answer(async () => {
        const rows = await readMaintenanceHistory(
          api,
          { vehicleId: vehicle_id ?? undefined, type },
          cursor ?? undefined,
          limit + 1
        )
        const page = rows.slice(0, limit)
        const last = page.at(-1)
        return {
          maintenance: page.map(describeMaintenance),
          next_cursor: rows.length > limit && last ? { service_date: last.service_date, id: last.id } : null,
        }
      })
  )

  server.registerTool(
    "ver_previsiones",
    {
      title: "Ver previsiones",
      description:
        "Las previsiones pendientes, de la más urgente a la menos. urgency: overdue = vencida (fecha pasada o kilometraje alcanzado), today = hoy, upcoming = en los próximos 30 días, later = más adelante o solo con un kilometraje aún no alcanzado.",
      inputSchema: z.strictObject({
        vehicle_id: uuidInput.nullish().describe("Sin él, muestra las de todos los vehículos."),
      }),
      annotations: READS,
    },
    ({ vehicle_id }) =>
      answer(async () => {
        const { vehicles, scheduledServices } = await readDataSnapshot(api)
        const forecasts = scheduledSchema
          .array()
          .parse(scheduledServices)
          .filter((forecast) => !vehicle_id || forecast.vehicle_id === vehicle_id)
          .map((forecast) => ({
            ...forecast,
            vehicles: { mileage: vehicles.find((vehicle) => vehicle.id === forecast.vehicle_id)?.mileage ?? null },
          }))
        return {
          today,
          forecasts: [
            ...selectScheduledServices(forecasts, today),
            ...selectLaterScheduledServices(forecasts, today),
          ].map(({ service, urgency, daysUntil }) => ({
            ...describeForecast(service),
            vehicle_mileage: service.vehicles.mileage,
            urgency,
            days_until: daysUntil,
          })),
        }
      })
  )
}
