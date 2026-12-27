// Spanish copy that says when a pending forecast is due.

import { formatCalendarDay } from "@/lib/data/calendar-day"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import type { ScheduleClassification } from "@/lib/data/scheduled-services"
import { formatMileage, formatShortDate } from "@/lib/formatters"

interface Forecast {
  type: string
  description?: string | null
  scheduled_date?: string | null
  scheduled_mileage?: number | null
  vehicles?: { make: string; model: string; mileage: number | null }
}
type ForecastRow = ScheduleClassification & { service: Forecast }

const dayAndMonth = (day: string) => formatCalendarDay(day, { day: "numeric", month: "short" })
const days = (count: number) => `${count.toLocaleString("es-ES")} ${count === 1 ? "día" : "días"}`

/** A forecast goes by its detail, or by its type when it has none. */
export const forecastName = ({ description, type }: Forecast) => description || maintenanceTypeLabel(type)

/** How long is left or how late it is: a figure to read at a glance, and what it means. */
export function forecastDue({ service, urgency, daysUntil }: ForecastRow): { figure: string; meaning: string } {
  const { scheduled_date: date, scheduled_mileage: mileage } = service
  const current = service.vehicles?.mileage ?? null
  switch (urgency) {
    case "overdue": {
      if (daysUntil !== null && daysUntil < 0) return { figure: days(-daysUntil), meaning: "de retraso" }
      const excess = (current ?? 0) - (mileage ?? 0)
      return excess > 0
        ? { figure: formatMileage(excess), meaning: "de más" }
        : { figure: formatMileage(mileage ?? null), meaning: "ya cumplidos" }
    }
    case "today":
      return { figure: "Hoy", meaning: "es el día" }
    case "upcoming":
      return { figure: days(daysUntil ?? 0), meaning: date ? `para el ${dayAndMonth(date)}` : "" }
    case "later":
      if (date) return { figure: dayAndMonth(date), meaning: `de ${Number(date.slice(0, 4))}` }
      return {
        figure: formatMileage(mileage ?? null),
        meaning: current === null ? "por kilómetros" : `faltan ${formatMileage((mileage ?? 0) - current)}`,
      }
    default:
      return urgency satisfies never
  }
}

/** How far a day still to come is: in days when it is near and in months when it is not. */
export function forecastCountdown(daysUntil: number): string {
  if (daysUntil === 1) return "mañana"
  return daysUntil < 60 ? `en ${days(daysUntil)}` : `en ${Math.round(daysUntil / 30.4)} meses`
}

/** What was asked of it: a day, a mileage or whichever comes first. */
export function forecastCriteria({ scheduled_date: date, scheduled_mileage: mileage }: Forecast): string {
  return [date && formatShortDate(date), typeof mileage === "number" && formatMileage(mileage)]
    .filter(Boolean)
    .join(" o ")
}

const COUNTS = ["", "Una", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve", "Diez"]

/** The title of the home page: what needs attention, before anything else. */
export function forecastHeadline(rows: readonly ScheduleClassification[]): string {
  if (rows.length === 0) return "Sin previsiones"
  for (const [urgency, one, several] of [
    ["overdue", "vencida", "vencidas"],
    ["today", "para hoy", "para hoy"],
  ] as const) {
    const count = rows.filter((row) => row.urgency === urgency).length
    if (count === 1) return `Una previsión ${one}`
    if (count > 1) return `${COUNTS[count] ?? count} previsiones ${several}`
  }
  return "Todo al día"
}

/** The sentence under the title: the first thing to come. `rows` are in order. */
export function forecastOutlook(rows: readonly ForecastRow[]): string {
  if (rows.length === 0) return "Añade una y sabrás qué le toca a cada vehículo y cuándo."
  const next = rows.find(({ urgency }) => urgency === "upcoming" || urgency === "later")?.service
  if (!next) return "Después no hay nada más previsto."
  const label = maintenanceTypeLabel(next.type)
  const name = next.description || label.charAt(0).toLowerCase() + label.slice(1)
  const vehicle = next.vehicles ? ` de ${next.vehicles.make} ${next.vehicles.model}` : ""
  const when = next.scheduled_date
    ? `el ${formatCalendarDay(next.scheduled_date, { day: "numeric", month: "long" })}`
    : `a los ${formatMileage(next.scheduled_mileage ?? null)}`
  return `Lo siguiente: ${name}${vehicle}, ${when}.`
}
