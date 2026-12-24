import { addCalendarDays, calendarDaysBetween, formatCalendarDay } from "@/lib/data/calendar-day"
import type { ScheduleClassification } from "@/lib/data/scheduled-services"

/** One day with maintenance of one vehicle. */
export interface ActivityDay {
  vehicle_id: string
  service_date: string
  total_cost: number
}

/** The whole history of a vehicle, added up by year and type; the latest year first. */
export type MaintenanceSummary = { year: number; type: string; record_count: number; total_cost: number }[]

export interface YearTotals {
  year: number
  recordCount: number
  totalCost: number
}

const inCents = (amount: number) => Math.round(amount * 100)

/** Spending of each month of a year, January first. */
export function monthlySpending(activity: readonly ActivityDay[], year: number): number[] {
  const cents = Array.from({ length: 12 }, () => 0)
  for (const { service_date, total_cost } of activity)
    if (Number(service_date.slice(0, 4)) === year) cents[Number(service_date.slice(5, 7)) - 1] += inCents(total_cost)
  return cents.map((value) => value / 100)
}

/** Totals of each year, the latest first, of one type or of all of them (`null`). */
export function yearTotals(summary: MaintenanceSummary, type: string | null): YearTotals[] {
  const years = new Map<number, { recordCount: number; cents: number }>()
  for (const row of summary) {
    if (type !== null && row.type !== type) continue
    const year = years.get(row.year) ?? { recordCount: 0, cents: 0 }
    years.set(row.year, {
      recordCount: year.recordCount + row.record_count,
      cents: year.cents + inCents(row.total_cost),
    })
  }
  return [...years]
    .map(([year, { recordCount, cents }]) => ({ year, recordCount, totalCost: cents / 100 }))
    .toSorted((a, b) => b.year - a.year)
}

/** The types in a history, the most repeated first. */
export function summaryTypes(summary: MaintenanceSummary): string[] {
  const counts = new Map<string, number>()
  for (const { type, record_count } of summary) counts.set(type, (counts.get(type) ?? 0) + record_count)
  return [...counts].toSorted(([a, left], [b, right]) => right - left || a.localeCompare(b)).map(([type]) => type)
}

// The timeline shows about four months of the past and six of the future.
const TIMELINE_START = -130
const TIMELINE_DAYS = 320

/** Where today is, in percent of the timeline. */
export const TIMELINE_NOW = (-TIMELINE_START / TIMELINE_DAYS) * 100

/** Position of a day in percent of the timeline: below 0 or over 100 when it is outside. */
function timelinePosition(day: string, today: string) {
  return ((calendarDaysBetween(today, day) - TIMELINE_START) / TIMELINE_DAYS) * 100
}

const isInside = (position: number) => position >= 0 && position <= 100

/** Labels of the timeline: every other month, away from the one of today and from the end. */
export function timelineMonths(today: string) {
  const start = addCalendarDays(today, TIMELINE_START)
  const [year, month] = [Number(start.slice(0, 4)), Number(start.slice(5, 7))]
  return [1, 3, 5, 7, 9]
    .map((offset) => new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10))
    .map((day) => ({ day, label: formatCalendarDay(day, { month: "short" }), position: timelinePosition(day, today) }))
    .filter(({ position }) => position < 95 && Math.abs(position - TIMELINE_NOW) > 9)
}

export interface VehicleTimeline {
  /** Days with maintenance. */
  done: number[]
  /** Where the oldest overdue forecast began to be so; mileage has no date, so it only marks today. */
  overdueFrom: number | null
  /** Pending forecasts with a date still to come. */
  planned: { position: number; soon: boolean }[]
}

type PendingForecast = ScheduleClassification & { service: { vehicle_id: string; scheduled_date?: string | null } }

/** What has been done to a vehicle and what is to come, as positions in percent of the timeline. */
export function vehicleTimeline(
  vehicleId: string,
  activity: readonly ActivityDay[],
  forecasts: readonly PendingForecast[],
  today: string
): VehicleTimeline {
  const timeline: VehicleTimeline = { done: [], overdueFrom: null, planned: [] }
  for (const day of activity) {
    const position = timelinePosition(day.service_date, today)
    if (day.vehicle_id === vehicleId && isInside(position)) timeline.done.push(position)
  }
  for (const { service, urgency, daysUntil } of forecasts) {
    if (service.vehicle_id !== vehicleId) continue
    const position = service.scheduled_date ? timelinePosition(service.scheduled_date, today) : null
    if (urgency === "overdue") {
      const from = position !== null && daysUntil !== null && daysUntil < 0 ? Math.max(position, 0) : TIMELINE_NOW
      timeline.overdueFrom = Math.min(timeline.overdueFrom ?? TIMELINE_NOW, from)
    } else if (position !== null && isInside(position) && !timeline.planned.some((one) => one.position === position)) {
      timeline.planned.push({ position, soon: urgency !== "later" })
    }
  }
  return timeline
}
