import { describe, expect, it } from "bun:test"
import { addMonths, mileageEvolution, vehicleReadings } from "@/lib/data/mileage-evolution"

const TODAY = "2026-12-27"
const reading = (day: string, mileage: number, vehicle_id = "a") => ({ vehicle_id, day, mileage })
const car = (mileage: number | null, id = "a") => ({ id, mileage })

describe("readings of a vehicle", () => {
  it("are its own, up to today, the oldest first", () => {
    const readings = [
      reading("2026-12-01", 300),
      reading("2026-06-01", 100),
      reading("2026-07-01", 150, "b"),
      reading("2027-01-10", 300),
    ]
    expect(vehicleReadings(car(300), readings, TODAY)).toEqual([
      { day: "2026-06-01", mileage: 100 },
      { day: "2026-12-01", mileage: 300 },
    ])
  })

  it("leave out what a later and lower one corrects", () => {
    const readings = [reading("2026-06-01", 100), reading("2026-07-01", 9000), reading("2026-07-02", 900)]
    expect(vehicleReadings(car(900), readings, TODAY).map(({ mileage }) => mileage)).toEqual([100, 900])
  })

  it("end in what the vehicle shows now, whatever a maintenance says after it", () => {
    const readings = [reading("2026-06-01", 100), reading("2026-07-01", 900), reading("2026-08-01", 90)]
    expect(vehicleReadings(car(900), readings, TODAY).map(({ mileage }) => mileage)).toEqual([100, 900])
    expect(vehicleReadings(car(500), readings.slice(0, 2), TODAY).map(({ mileage }) => mileage)).toEqual([100])
  })

  it("are none for a vehicle without mileage", () => {
    expect(vehicleReadings(car(null), [reading("2026-06-01", 100)], TODAY)).toEqual([])
  })
})

describe("evolution", () => {
  it("starts where the range cuts the line between two readings", () => {
    const readings = [
      { day: "2026-09-17", mileage: 1000 },
      { day: "2026-10-07", mileage: 1200 },
      { day: "2026-12-17", mileage: 1910 },
    ]
    const evolution = mileageEvolution(readings, TODAY, 3)
    expect(evolution?.points).toEqual([
      { day: "2026-09-27", mileage: 1100 },
      { day: "2026-10-07", mileage: 1200 },
      { day: "2026-12-17", mileage: 1910 },
    ])
    expect(evolution?.cut).toBe(true)
    expect(evolution?.distance).toBe(810)
    expect(evolution?.perMonth).toBeCloseTo(304.4, 0)
  })

  it("starts in the first reading when there is none before", () => {
    const evolution = mileageEvolution(
      [
        { day: "2026-11-27", mileage: 1000 },
        { day: "2026-12-27", mileage: 1600 },
      ],
      TODAY,
      12
    )
    expect(evolution?.cut).toBe(false)
    expect(evolution?.distance).toBe(600)
  })

  it("needs two points in the range", () => {
    expect(mileageEvolution([], TODAY, 6)).toBeNull()
    expect(mileageEvolution([{ day: "2026-12-01", mileage: 5 }], TODAY, 6)).toBeNull()
    const old = [
      { day: "2025-01-01", mileage: 5 },
      { day: "2025-02-01", mileage: 9 },
    ]
    expect(mileageEvolution(old, TODAY, 6)).toBeNull()
  })

  it("has no monthly average with less than two weeks behind it", () => {
    const readings = [
      { day: "2026-12-26", mileage: 1000 },
      { day: "2026-12-27", mileage: 1500 },
    ]
    expect(mileageEvolution(readings, TODAY, 6)).toMatchObject({ distance: 500, perMonth: null })
  })
})

it("months keep their day, or their last one", () => {
  expect(addMonths("2026-12-31", -6)).toBe("2026-06-30")
  expect(addMonths("2026-12-27", -12)).toBe("2025-12-27")
  expect(addMonths("2026-12-01", 1)).toBe("2027-01-01")
})
