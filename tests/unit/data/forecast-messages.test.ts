import { describe, expect, it } from "bun:test"
import {
  forecastCountdown,
  forecastCriteria,
  forecastDue,
  forecastHeadline,
  forecastName,
  forecastOutlook,
} from "@/lib/data/forecast-messages"
import { classifyScheduledService } from "@/lib/data/scheduled-services"

const TODAY = "2026-12-24"
function row(scheduled_date: string | null, scheduled_mileage: number | null = null, mileage: number | null = 100) {
  const service = {
    type: "oil_change",
    status: "pending" as const,
    scheduled_date,
    scheduled_mileage,
    vehicles: { make: "Seat", model: "León", mileage },
  }
  const classification = classifyScheduledService(service, TODAY)
  if (!classification) throw new Error("pending forecasts have an urgency")
  return { service, ...classification }
}

it.each([
  [1, "mañana"],
  [17, "en 17 días"],
  [59, "en 59 días"],
  [60, "en 2 meses"],
  [365, "en 12 meses"],
])("a day %i days away is %s", (daysUntil, text) => {
  expect(forecastCountdown(daysUntil)).toBe(text)
})

describe("when a forecast is due", () => {
  it.each([
    [row("2026-12-23"), "1 día", "de retraso"],
    [row("2026-12-05"), "19 días", "de retraso"],
    [row(TODAY), "Hoy", "es el día"],
    [row("2027-01-09"), "16 días", "para el 9 ene"],
    [row("2027-06-01"), "1 jun", "de 2027"],
    [row(null, 40), "60 km", "de más"],
    [row(null, 100), "100 km", "ya cumplidos"],
    [row(null, 15000), "15.000 km", "faltan 14.900 km"],
    [row(null, 15000, null), "15.000 km", "por kilómetros"],
    // Late by both, the date says more.
    [row("2026-12-05", 40), "19 días", "de retraso"],
    [row("2027-06-01", 40), "60 km", "de más"],
  ])("%#", (forecast, figure, meaning) => {
    expect(forecastDue(forecast)).toEqual({ figure, meaning })
  })

  it("names the forecast and what was asked of it", () => {
    expect(forecastName(row(TODAY).service)).toBe("Cambio de aceite")
    expect(forecastName({ type: "oil_change", description: "5W-30" })).toBe("5W-30")
    expect(forecastCriteria(row("2026-12-05", 40).service)).toBe("5 dic 2026 o 40 km")
    expect(forecastCriteria(row(null, 0).service)).toBe("0 km")
    expect(forecastCriteria(row("2026-12-05").service)).toBe("5 dic 2026")
  })
})

describe("home title", () => {
  const late = row("2026-12-05")
  const today = row(TODAY)
  const next = row("2027-01-09")

  it.each([
    [[], "Sin previsiones"],
    [[next], "Todo al día"],
    [[today, next], "Una previsión para hoy"],
    [[late, today, next], "Una previsión vencida"],
    [[late, late, next], "Dos previsiones vencidas"],
    [Array.from({ length: 11 }, () => late), "11 previsiones vencidas"],
  ])("%#", (rows, headline) => {
    expect(forecastHeadline(rows)).toBe(headline)
  })

  it("says what comes next", () => {
    expect(forecastOutlook([late, next])).toBe("Lo siguiente: cambio de aceite de Seat León, el 9 de enero.")
    expect(forecastOutlook([row(null, 15000)])).toBe("Lo siguiente: cambio de aceite de Seat León, a los 15.000 km.")
    expect(forecastOutlook([late])).toBe("Después no hay nada más previsto.")
    expect(forecastOutlook([])).toContain("Añade una")
  })
})
