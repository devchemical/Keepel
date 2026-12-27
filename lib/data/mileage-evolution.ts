import { calendarDaysBetween } from "@/lib/data/calendar-day"

/** What the odometer of one vehicle showed on a day, written down by hand or with a maintenance. */
export interface MileageReading {
  vehicle_id: string
  day: string
  mileage: number
}

export type MileagePoint = Pick<MileageReading, "day" | "mileage">

const DAYS_A_MONTH = 365.25 / 12
/** With fewer days between the first reading and the last one, a monthly average says nothing. */
const MIN_AVERAGE_DAYS = 14

/**
 * The readings of a vehicle, the oldest first, up to the one of the mileage it shows now. An odometer never goes back,
 * so a lower reading corrects the higher ones before it.
 */
export function vehicleReadings(
  { id, mileage: current }: { id: string; mileage: number | null },
  readings: readonly MileageReading[],
  today: string
): MileagePoint[] {
  if (current === null) return []
  const own = readings
    .filter(({ vehicle_id, day, mileage }) => vehicle_id === id && day <= today && mileage <= current)
    .map(({ day, mileage }) => ({ day, mileage }))
    .toSorted((a, b) => a.day.localeCompare(b.day) || a.mileage - b.mileage)
  const end = own.findLastIndex(({ mileage }) => mileage === current)
  const points: MileagePoint[] = []
  let ceiling = current
  for (const point of (end < 0 ? own : own.slice(0, end + 1)).toReversed()) {
    if (point.mileage > ceiling) continue
    ceiling = point.mileage
    points.push(point)
  }
  return points.toReversed()
}

export interface MileageEvolution {
  points: MileagePoint[]
  /** The first point is not a reading, but where the range cuts the line between two of them. */
  cut: boolean
  distance: number
  /** `null` while there are too few days to tell. */
  perMonth: number | null
}

/** What a vehicle has done in the last months; `null` when there are not two points to compare. */
export function mileageEvolution(
  readings: readonly MileagePoint[],
  today: string,
  months: number
): MileageEvolution | null {
  const from = addMonths(today, -months)
  const inside = readings.filter(({ day }) => day >= from)
  const before = readings.findLast(({ day }) => day < from)
  const next = inside[0]
  const cut = Boolean(before && next && next.day !== from)
  const points =
    cut && before && next
      ? [
          {
            day: from,
            mileage: Math.round(
              before.mileage +
                ((next.mileage - before.mileage) * calendarDaysBetween(before.day, from)) /
                  calendarDaysBetween(before.day, next.day)
            ),
          },
          ...inside,
        ]
      : inside
  const [first, last] = [points[0], points.at(-1)]
  if (!first || !last || first === last) return null
  const distance = last.mileage - first.mileage
  const days = calendarDaysBetween(first.day, last.day)
  return { points, cut, distance, perMonth: days < MIN_AVERAGE_DAYS ? null : (distance / days) * DAYS_A_MONTH }
}

/** The same day some months away, or the last one of a shorter month. */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number)
  const lastDate = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, lastDate))).toISOString().slice(0, 10)
}
