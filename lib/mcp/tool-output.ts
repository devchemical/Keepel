import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import type { Tables } from "@/lib/db/database.types"

// What a tool answers reaches the model provider, so each field is named here. The licence plate, the VIN and the
// account id are left out on purpose (ADR 0007).

export function describeVehicle(vehicle: Tables<"vehicles">) {
  const { id, make, model, year, color, mileage } = vehicle
  return { id, make, model, year, color, mileage }
}

export function describeMaintenance(record: Tables<"maintenance_records">) {
  const { id, vehicle_id, type, description, cost, mileage, service_date, notes } = record
  return {
    id,
    vehicle_id,
    type,
    type_label: maintenanceTypeLabel(type),
    description,
    cost,
    mileage,
    service_date,
    notes,
  }
}

export function describeForecast(forecast: Tables<"scheduled_services">) {
  const { id, vehicle_id, type, description, scheduled_date, scheduled_mileage, notes } = forecast
  return {
    id,
    vehicle_id,
    type,
    type_label: maintenanceTypeLabel(type),
    description,
    scheduled_date,
    scheduled_mileage,
    notes,
  }
}
