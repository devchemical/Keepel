import type { ScheduledService, Vehicle } from "@/contexts"
import { addCalendarDays } from "@/lib/data/calendar-day"
import type { ActivityDay } from "@/lib/data/maintenance-activity"
import { selectLaterScheduledServices, selectScheduledServices } from "@/lib/data/scheduled-services"

const LEON = { make: "Seat", model: "León", year: 2018, license_plate: "1234 BCD", mileage: 87430 }
const YARIS = { make: "Toyota", model: "Yaris", year: 2021, license_plate: "5678 FGH", mileage: 41200 }
const BERLINGO = { make: "Citroën", model: "Berlingo", year: 2015, license_plate: "9012 JKL", mileage: 163900 }

type ExampleForecast = Pick<
  ScheduledService,
  "vehicle_id" | "type" | "description" | "scheduled_date" | "scheduled_mileage" | "vehicles" | "status"
>

/** Three made-up vehicles around a day, so that the example on the landing page never looks old. */
export function exampleTimelines(today: string) {
  const vehicles: Pick<Vehicle, "id" | "make" | "model" | "license_plate">[] = [
    { id: "leon", ...LEON },
    { id: "yaris", ...YARIS },
    { id: "berlingo", ...BERLINGO },
  ]
  const activity: ActivityDay[] = [
    { vehicle_id: "leon", service_date: addCalendarDays(today, -96), total_cost: 89.9 },
    { vehicle_id: "leon", service_date: addCalendarDays(today, -41), total_cost: 240 },
    { vehicle_id: "yaris", service_date: addCalendarDays(today, -63), total_cost: 118.5 },
    { vehicle_id: "berlingo", service_date: addCalendarDays(today, -112), total_cost: 64 },
    { vehicle_id: "berlingo", service_date: addCalendarDays(today, -20), total_cost: 310.75 },
  ]
  const forecasts: ExampleForecast[] = [
    forecast("leon", LEON, "oil_change", { scheduled_date: addCalendarDays(today, -12) }),
    forecast("leon", LEON, "belts_hoses", { scheduled_date: addCalendarDays(today, 118) }),
    forecast("yaris", YARIS, "brake_service", { scheduled_date: addCalendarDays(today, 17) }),
    forecast("yaris", YARIS, "air_filter", { scheduled_date: addCalendarDays(today, 152) }),
    forecast("berlingo", BERLINGO, "coolant", { scheduled_date: addCalendarDays(today, 74) }),
  ]
  return {
    vehicles,
    activity,
    forecasts: [...selectScheduledServices(forecasts, today), ...selectLaterScheduledServices(forecasts, today)],
  }
}

function forecast(
  vehicleId: string,
  vehicle: ExampleForecast["vehicles"],
  type: string,
  criteria: Pick<ExampleForecast, "scheduled_date" | "scheduled_mileage">
): ExampleForecast {
  return { vehicle_id: vehicleId, vehicles: vehicle, type, status: "pending", ...criteria }
}

/** The last two whole years of one of them, the latest first. */
export function exampleHistory(today: string) {
  const year = Number(today.slice(0, 4)) - 1
  return [
    {
      year,
      records: [
        record(`${year}-10-07`, "tire_rotation", "Con equilibrado", 79850, 48),
        record(`${year}-05-19`, "oil_change", "Aceite 5W-30 y filtro", 74300, 94.5),
      ],
    },
    {
      year: year - 1,
      records: [
        record(`${year - 1}-11-12`, "battery", null, 68120, 118),
        record(`${year - 1}-06-03`, "brake_service", "Pastillas delanteras", 61490, 146.8),
        record(`${year - 1}-04-22`, "oil_change", "Aceite 5W-30 y filtro", 59200, 89.9),
      ],
    },
  ]
}

function record(service_date: string, type: string, description: string | null, mileage: number, cost: number) {
  return { service_date, type, description, mileage, cost, notes: null }
}
