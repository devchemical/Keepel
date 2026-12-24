import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { readStoredData, resetControlledServices } from "./support/controlled-services-config"
import { loseMaintenanceResponses } from "./support/data-api-routes"
import { openAddMaintenance, openNewForecast } from "./support/shell"

const synthetic = "00000000-0000-4000-8000-000000000093"
const leon = { id: "00000000-0000-4000-8000-000000000193", make: "Seat", model: "León", license_plate: "4821 LBC" }
const history = (vehicleId: string) => `/vehicles/${vehicleId}/maintenance`
const vehicle = (page: Page, name: RegExp) => page.getByRole("dialog").getByRole("radio", { name })

test("maintenance is added from any view to the vehicle that is chosen", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, otherVehicles: [leon] })
  await loginWithPassword(page)
  const dialog = await openAddMaintenance(page)
  // With several vehicles none is assumed.
  await expect(dialog.getByRole("group", { name: "Vehículo" }).getByRole("radio", { checked: true })).toHaveCount(0)
  await dialog.getByLabel("Qué se ha hecho").selectOption({ label: "Batería" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento" }).click()
  await expect(dialog.getByRole("alert")).toHaveText("Elige el vehículo.")

  await vehicle(page, /Seat León\s*4821 LBC/).check()
  await dialog.getByLabel("Coste (€)").fill("119")
  await dialog.getByRole("button", { name: "Guardar mantenimiento" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("Mantenimiento guardado")).toBeVisible()
  expect((await readStoredData(request)).records).toMatchObject([{ vehicle_id: leon.id, type: "battery", cost: 119 }])

  // The next one starts from nothing.
  await openAddMaintenance(page)
  await expect(vehicle(page, /León/)).not.toBeChecked()
  await expect(dialog.getByLabel("Coste (€)")).toHaveValue("")
})

test("the same dialog plans maintenance that is still to be done", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, otherVehicles: [leon] })
  await loginWithPassword(page)
  const dialog = await openNewForecast(page)
  await vehicle(page, /León/).check()
  await dialog.getByLabel("Qué toca hacer").selectOption({ label: "Bujías" })
  await dialog.getByRole("button", { name: "Guardar previsión" }).click()
  await expect(dialog.getByRole("alert")).toContainText("indica una fecha o unos kilómetros")
  await dialog.getByLabel("Kilómetros").fill("90000")
  await dialog.getByRole("button", { name: "Guardar previsión" }).click()
  await expect(dialog).toBeHidden()
  const saved = await readStoredData(request)
  expect(saved.records).toEqual([])
  expect(saved.schedules).toMatchObject([{ vehicle_id: leon.id, type: "spark_plugs", scheduled_mileage: 90000 }])

  await openAddMaintenance(page)
  await expect(dialog.getByRole("radio", { name: "Ya está hecho" })).toBeChecked()
})

test("the view of a vehicle chooses it, and a draft does not pass to another one", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, otherVehicles: [leon] })
  await loginWithPassword(page, history(leon.id))
  let dialog = await openAddMaintenance(page)
  await expect(vehicle(page, /León/)).toBeChecked()
  await dialog.getByLabel("Kilómetros").fill("87430")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()

  // Closed by mistake, nothing is lost.
  await openAddMaintenance(page)
  await expect(dialog.getByLabel("Kilómetros")).toHaveValue("87430")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()

  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Vehículos" }).click()
  await page
    .locator(`a[href="${history(synthetic)}"]:not([role])`)
    .first()
    .click()
  await expect(page).toHaveURL(history(synthetic))
  dialog = await openAddMaintenance(page)
  await expect(vehicle(page, /Synthetic/)).toBeChecked()
  await expect(dialog.getByLabel("Kilómetros")).toHaveValue("")
})

test("a forecast of the same type is offered, and completed only when it is ticked", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true })
  await loginWithPassword(page, history(synthetic))
  const dialog = await openAddMaintenance(page)
  const completes = dialog.getByRole("checkbox", { name: "Completa la previsión del 1 de enero de 2026" })
  for (const status of ["pending", "completed"]) {
    await expect(completes).toHaveCount(0)
    await dialog.getByLabel("Qué se ha hecho").selectOption({ label: "Cambio de aceite" })
    await expect(completes).not.toBeChecked()
    if (status === "completed") await completes.check()
    await dialog.getByRole("button", { name: "Guardar mantenimiento" }).click()
    await expect(dialog).toBeHidden()
    expect((await readStoredData(request)).forecast.status).toBe(status)
    await openAddMaintenance(page)
  }
})

test("a draft whose write is confirmed from the recovery panel cannot be saved twice", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true })
  const lost = await loseMaintenanceResponses(page)
  await loginWithPassword(page, history(synthetic))
  const dialog = await openAddMaintenance(page)
  await dialog.getByLabel("Qué se ha hecho").selectOption({ label: "Batería" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento" }).click()
  await expect(dialog.getByRole("alert")).toContainText("Resultado pendiente de confirmar")
  await dialog.getByRole("button", { name: "Cancelar" }).click()
  await expect(dialog).toBeHidden()
  lost.restore()
  await page.getByRole("main").getByRole("button", { name: "Comprobar resultado" }).click()
  await expect(page.getByRole("heading", { level: 3, name: /^\d{4}$/ })).toBeVisible()

  await openAddMaintenance(page)
  await expect(dialog.getByLabel("Qué se ha hecho")).toHaveValue("")
})

test("without vehicles, the dialog says what to do first", async ({ page, request }) => {
  // On a phone the floating bar offers it even before there is a vehicle.
  await page.setViewportSize({ width: 390, height: 844 })
  await resetControlledServices(request, { emptyVehicles: true })
  await loginWithPassword(page)
  const dialog = await openAddMaintenance(page)
  await expect(dialog).toContainText("Aún no tienes vehículos")
  await dialog.getByRole("link", { name: "Ir a Vehículos" }).click()
  await expect(page).toHaveURL(/\/vehicles$/)
  await expect(dialog).toBeHidden()
})
