import { describe, expect, it } from "bun:test"
import {
  monthlySpending,
  summaryTypes,
  TIMELINE_NOW,
  timelineMonths,
  vehicleTimeline,
  yearTotals,
} from "@/lib/data/maintenance-activity"

const TODAY = "2026-12-24"
const day = (service_date: string, total_cost = 0, vehicle_id = "a") => ({ vehicle_id, service_date, total_cost })
const forecast = (scheduled_date: string | null, urgency: "overdue" | "today" | "upcoming" | "later", days = 0) => ({
  service: { vehicle_id: "a", scheduled_date },
  urgency,
  daysUntil: scheduled_date === null ? null : days,
})

describe("spending and totals", () => {
  it("adds up each month of the year, of every vehicle, without floating point noise", () => {
    const months = monthlySpending([day("2026-01-02", 0.1), day("2026-01-31", 0.2, "b"), day("2025-12-31", 99)], 2026)
    expect(months).toHaveLength(12)
    expect(months[0]).toBe(0.3)
    expect(months.slice(1).every((value) => value === 0)).toBe(true)
  })

  const summary = [
    { year: 2025, type: "battery", record_count: 1, total_cost: 119 },
    { year: 2026, type: "battery", record_count: 1, total_cost: 0.1 },
    { year: 2026, type: "oil_change", record_count: 2, total_cost: 0.2 },
  ]

  it("totals each year, the latest first, of every type or of one", () => {
    expect(yearTotals(summary, null)).toEqual([
      { year: 2026, recordCount: 3, totalCost: 0.3 },
      { year: 2025, recordCount: 1, totalCost: 119 },
    ])
    expect(yearTotals(summary, "oil_change")).toEqual([{ year: 2026, recordCount: 2, totalCost: 0.2 }])
    expect(yearTotals([], null)).toEqual([])
  })

  it("lists the types by how often they repeat, and by name when tied", () => {
    expect(summaryTypes(summary)).toEqual(["battery", "oil_change"])
    expect(summaryTypes([...summary, { year: 2024, type: "oil_change", record_count: 1, total_cost: 0 }])[0]).toBe(
      "oil_change"
    )
  })
})

describe("timeline", () => {
  it("shows only what was done to the vehicle within the window, and today in its place", () => {
    const { done } = vehicleTimeline("a", [day("2020-01-01"), day(TODAY), day(TODAY, 0, "b")], [], TODAY)
    expect(done).toEqual([TIMELINE_NOW])
  })

  it("an overdue forecast runs from its day, or from the start of the window, up to today", () => {
    const from = (date: string | null, days = 0) =>
      vehicleTimeline("a", [], [forecast(date, "overdue", days)], TODAY).overdueFrom
    expect(from("2026-12-08", -16)).toBeCloseTo(TIMELINE_NOW - 5)
    expect(from("2020-01-01", -2549)).toBe(0)
    // Overdue by mileage: no day says since when, even if its date is still to come.
    expect(from(null)).toBe(TIMELINE_NOW)
    expect(from("2027-02-01", 39)).toBe(TIMELINE_NOW)
  })

  it("marks forecasts to come, and leaves out those too far or with no date", () => {
    const rows = [
      forecast("2027-01-09", "upcoming", 16),
      forecast("2027-06-01", "later", 159),
      forecast("2028-06-01", "later", 525),
      forecast(null, "later"),
    ]
    const { planned, overdueFrom } = vehicleTimeline("a", [], rows, TODAY)
    expect(planned.map(({ soon }) => soon)).toEqual([true, false])
    expect(planned[0].position).toBeCloseTo(TIMELINE_NOW + 5)
    expect(overdueFrom).toBeNull()
    expect(vehicleTimeline("b", [], rows, TODAY).planned).toEqual([])
  })

  it.each(["2026-01-01", "2026-01-31", "2026-06-15", "2026-10-20", TODAY])("labels months in order on %s", (today) => {
    const months = timelineMonths(today)
    expect(months.length).toBeGreaterThanOrEqual(3)
    expect(months.map(({ position }) => position)).toEqual(
      months.map(({ position }) => position).toSorted((a, b) => a - b)
    )
    for (const { position } of months) {
      expect(position).toBeGreaterThanOrEqual(0)
      expect(position).toBeLessThan(95)
      expect(Math.abs(position - TIMELINE_NOW)).toBeGreaterThan(9)
    }
  })
})
