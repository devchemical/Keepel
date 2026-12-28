import { describe, expect, it } from "bun:test"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"

describe("maintenanceTypeLabel", () => {
  it("returns the Spanish label of a known type", () => {
    expect(maintenanceTypeLabel("oil_change")).toBe("Cambio de aceite")
  })

  it("falls back to the raw value of an unknown type", () => {
    expect(maintenanceTypeLabel("legacy")).toBe("legacy")
  })
})
