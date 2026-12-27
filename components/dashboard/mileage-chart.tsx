"use client"

import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { addCalendarDays, calendarDaysBetween, formatCalendarDay } from "@/lib/data/calendar-day"
import { addMonths, type MileagePoint } from "@/lib/data/mileage-evolution"
import { formatMileage, formatNumber, formatShortDate } from "@/lib/formatters"
import styles from "./mileage-chart.module.css"

interface MileageChartProps {
  /** Of the vehicle. */
  name: string
  /** At least two. */
  points: MileagePoint[]
  /** The first point is where the range starts, not a reading. */
  cut: boolean
  from: string
  to: string
}

const read = ({ day, mileage }: MileagePoint) => `${formatMileage(mileage)}, ${formatShortDate(day)}`

/** The odometer over time, from one reading to the next. Each one is read with the pointer or with the arrow keys. */
export function MileageChart({ name, points, cut, from, to }: MileageChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const last = points.length - 1
  const shown = active === null ? null : Math.min(active, last)
  const point = shown === null ? null : points[shown]
  const before = shown ? points[shown - 1] : null

  const { low, high, ticks } = mileageScale(points.map(({ mileage }) => mileage))
  const x = (day: string) => (calendarDaysBetween(from, day) / calendarDaysBetween(from, to)) * 100
  const y = (mileage: number) => ((mileage - low) / (high - low)) * 100
  const at = ({ day, mileage }: MileagePoint) => ({ "--x": x(day), "--y": y(mileage) }) as CSSProperties

  const follow = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const position = ((event.clientX - box.left) / box.width) * 100
    const distances = points.map(({ day }) => Math.abs(x(day) - position))
    setActive(distances.indexOf(Math.min(...distances)))
  }
  const step = (event: KeyboardEvent) => {
    const next = nextPoint(event.key, shown ?? last, last)
    if (next === null) return
    event.preventDefault()
    setActive(Math.max(0, Math.min(last, next)))
  }

  return (
    <div className={styles.chart}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Kilometraje de ${name}`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={shown ?? last}
        aria-valuetext={read(point ?? points[last])}
        className={styles.plot}
        onPointerMove={follow}
        onPointerDown={follow}
        // A finger always leaves when it lifts: what it pointed at stays until the next press elsewhere.
        onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
        onFocus={(event) => event.currentTarget.matches(":focus-visible") && setActive(last)}
        onBlur={() => setActive(null)}
        onKeyDown={step}
      >
        {ticks.map((tick) => (
          <span key={tick} aria-hidden="true" className={styles.tick} style={{ "--y": y(tick) } as CSSProperties}>
            <span>{formatNumber(tick)}</span>
          </span>
        ))}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.lines}>
          <polyline
            points={points.map(({ day, mileage }) => `${x(day)},${100 - y(mileage)}`).join(" ")}
            className={styles.line}
          />
        </svg>
        {points.map((reading, index) =>
          cut && index === 0 ? null : (
            <span
              key={reading.day}
              aria-hidden="true"
              data-large={index === last || index === shown || undefined}
              className={styles.dot}
              style={at(reading)}
            />
          )
        )}
        {point && (
          <>
            <span aria-hidden="true" className={styles.crosshair} style={at(point)} />
            <span
              aria-hidden="true"
              data-side={x(point.day) < 25 ? "start" : x(point.day) > 75 ? "end" : undefined}
              data-under={y(point.mileage) > 60 || undefined}
              className={styles.tooltip}
              style={at(point)}
            >
              <b>{formatMileage(point.mileage)}</b>
              {formatShortDate(point.day)}
              {before && (
                <span>
                  +{formatMileage(point.mileage - before.mileage)} desde el{" "}
                  {formatCalendarDay(before.day, { day: "numeric", month: "short" })}
                </span>
              )}
            </span>
          </>
        )}
      </div>
      <div aria-hidden="true" className={styles.months}>
        {monthTicks(from, to).map((day) => (
          <span key={day} style={{ "--x": x(day) } as CSSProperties}>
            {formatCalendarDay(day, { month: "short" })}
          </span>
        ))}
      </div>
    </div>
  )
}

function nextPoint(key: string, current: number, last: number): number | null {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return current - 1
    case "ArrowRight":
    case "ArrowUp":
      return current + 1
    case "Home":
      return 0
    case "End":
      return last
    default:
      return null
  }
}

/** Three or four round figures around the data. */
function mileageScale(values: number[]) {
  const [min, max] = [Math.min(...values), Math.max(...values)]
  const rough = Math.max(max - min, 30) / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5].find((factor) => factor * power >= rough) ?? 10) * power
  const low = Math.floor(min / step) * step
  const high = Math.max(Math.ceil(max / step) * step, low + step)
  return { low, high, ticks: Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step) }
}

/** The first of each month, or of every other one, away from the end. */
function monthTicks(from: string, to: string) {
  const months = Math.round(calendarDaysBetween(from, to) / 30.4)
  const every = months > 7 ? 2 : 1
  const first = addMonths(`${from.slice(0, 7)}-01`, 1)
  const end = addCalendarDays(to, -Math.round(months))
  return Array.from({ length: Math.ceil(months / every) }, (_, i) => addMonths(first, i * every)).filter(
    (day) => day <= end
  )
}
