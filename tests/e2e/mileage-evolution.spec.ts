import { expect, test } from "@playwright/test"
import { addCalendarDays, localToday } from "@/lib/data/calendar-day"
import { loginWithPassword } from "./support/auth"
import { resetControlledServices } from "./support/controlled-services-config"

const ago = (days: number) => addCalendarDays(localToday(), -days)
const record = (id: number, days: number, mileage: number) => ({
  id: `00000000-0000-4000-8000-000000000${id}`,
  type: "oil_change",
  service_date: ago(days),
  mileage,
})

test("the home page shows the mileage of a vehicle and how it has changed in the chosen time", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, {
    maintenance: true,
    vehicleMileage: 20000,
    records: [record(301, 300, 9000), record(302, 60, 18000), record(303, 20, 20000)],
    otherVehicles: [{ id: "00000000-0000-4000-8000-000000000095", make: "Vespa", model: "Primavera" }],
  })
  await loginWithPassword(page)
  const section = page.getByRole("region", { name: "Kilometraje" })
  const chart = section.getByRole("slider", { name: "Kilometraje de Synthetic Maintenance" })
  await expect(section.getByText("20.000 km", { exact: true })).toBeVisible()

  await section.getByText("3 meses", { exact: true }).click()
  await chart.focus()
  await expect(chart).toHaveAttribute("aria-valuetext", /^20\.000 km, /)
  await page.keyboard.press("ArrowLeft")
  await expect(chart).toHaveAttribute("aria-valuetext", /^18\.000 km, /)
  await section.getByText("1 año", { exact: true }).click()
  await expect(section.getByText("+11.000 km", { exact: true })).toBeVisible()

  await section.getByRole("button", { name: "Actualizar kilómetros" }).click()
  const dialog = page.getByRole("dialog", { name: "Actualizar kilómetros" })
  await dialog.getByLabel("Kilómetros").fill("20500")
  await dialog.getByRole("button", { name: "Guardar" }).click()
  await expect(dialog).toBeHidden()
  await expect(section.getByText("20.500 km", { exact: true })).toBeVisible()
  await expect(section.getByText("+11.500 km", { exact: true })).toBeVisible()

  await section.getByText("Vespa Primavera", { exact: true }).click()
  await expect(section.getByText("Aún no hay evolución")).toBeVisible()
  await expect(chart).toHaveCount(0)
})
