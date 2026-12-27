import type { Database, Tables } from "@/lib/db/database.types"
import type { DataApi } from "./data-api-client"
import type { ActivityDay, MaintenanceSummary } from "./maintenance-activity"
import type { MileageReading } from "./mileage-evolution"

export const HISTORY_PAGE_SIZE = 25
export type HistoryCursor = { service_date: string; id: string }
export type MaintenanceTotals = Database["public"]["Functions"]["maintenance_totals"]["Returns"][number]

// Reads are scoped to the verified session account on the server; the browser supplies no identity.

/** One history page in lexicographic descending (service_date, id) order: dates alone would skip ties. */
export async function readMaintenanceHistory(
  api: DataApi,
  { vehicleId, type }: { vehicleId?: string; type?: string | null } = {},
  cursor?: HistoryCursor,
  limit = HISTORY_PAGE_SIZE
): Promise<Tables<"maintenance_records">[]> {
  const result = await api.call("history", {
    ...(vehicleId ? { vehicleId } : {}),
    ...(type ? { type } : {}),
    ...(cursor ? { cursor: { service_date: cursor.service_date, id: cursor.id } } : {}),
    limit,
  })
  if (result.error || !Array.isArray(result.data)) throw new Error("No se pudo cargar el historial")
  return result.data as Tables<"maintenance_records">[]
}

/** What the whole history of a vehicle adds up to, by year and type. */
export async function readMaintenanceSummary(api: DataApi, vehicleId: string): Promise<MaintenanceSummary> {
  const result = await api.call("maintenance_summary", { vehicleId })
  if (result.error || !Array.isArray(result.data)) throw new Error("No se pudieron cargar los totales")
  return result.data as MaintenanceSummary
}

/** A forecast completed by a maintenance record; deleting the record returns it to pending. */
export interface CompletedForecast {
  type: string
  scheduled_date: string | null
}

/**
 * The owner's forecast completed by a maintenance record, or `null` when it completed none.
 * Completed forecasts are outside the snapshot, so this is read when the delete dialog opens.
 */
export async function readCompletedForecast(api: DataApi, recordId: string): Promise<CompletedForecast | null> {
  const result = await api.call("completed_forecast", { recordId })
  if (result.error) throw new Error("Completed forecast lookup failed")
  return (result.data as CompletedForecast | null) ?? null
}

interface DataSnapshot {
  vehicles: Tables<"vehicles">[]
  maintenanceRecords: Tables<"maintenance_records">[]
  scheduledServices: Tables<"scheduled_services">[]
  totals: MaintenanceTotals
  activity: ActivityDay[]
  mileageReadings: MileageReading[]
}

function isSnapshot(value: unknown): value is DataSnapshot {
  if (typeof value !== "object" || value === null) return false
  const snapshot = value as Record<string, unknown>
  return (
    Array.isArray(snapshot.vehicles) &&
    Array.isArray(snapshot.maintenanceRecords) &&
    Array.isArray(snapshot.scheduledServices) &&
    Array.isArray(snapshot.activity) &&
    Array.isArray(snapshot.mileageReadings) &&
    typeof snapshot.totals === "object" &&
    snapshot.totals !== null
  )
}

/** Complete vehicle and pending-forecast collections, the five latest records, account totals, recent activity and mileage. */
export async function readDataSnapshot(api: DataApi): Promise<DataSnapshot> {
  const result = await api.call("snapshot", {})
  if (result.error || !isSnapshot(result.data)) throw new Error("No se pudieron cargar los datos")
  const { vehicles, ...rest } = result.data
  return {
    ...rest,
    vehicles: vehicles.toSorted(
      (a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || b.id.localeCompare(a.id)
    ),
  }
}
