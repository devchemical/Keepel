import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { readStoredData, resetControlledServices } from "./support/controlled-services-config"
import { rejected, routeDataOperation, unavailable } from "./support/data-api-routes"

const vehicleId = "00000000-0000-4000-8000-000000000093"
const historyPath = `/vehicles/${vehicleId}/maintenance`
const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`
const record = (number: number, type: string, service_date: string, cost: number) => ({
  id: id(number),
  type,
  service_date,
  cost,
  created_at: `${service_date}T00:00:00Z`,
})
const records = [
  record(401, "brake_service", "2026-03-08", 100),
  record(402, "oil_change", "2026-02-01", 30.1),
  record(403, "brake_service", "2025-05-02", 50.2),
  record(404, "oil_change", "2025-05-01", 7),
]
const mileageForecast = {
  id: id(501),
  vehicle_id: vehicleId,
  user_id: id(51),
  type: "coolant",
  description: null,
  scheduled_date: null,
  scheduled_mileage: 15000,
  status: "pending",
  notes: null,
  completed_record_id: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
}
const year = (page: Page, name: string) => page.getByRole("region", { name, exact: true })

test("the home page says what needs attention and what this year has cost", async ({ page, request }) => {
  await resetControlledServices(request, {
    maintenance: true,
    vehicleMileage: 15400,
    records,
    schedules: [mileageForecast],
  })
  await page.clock.setFixedTime(new Date("2026-11-05T10:00:00Z"))
  await loginWithPassword(page)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Una previsión vencida")
  await expect(page.getByRole("listitem", { name: "Refrigerante", exact: true })).toContainText("400 km de más")
  const vehicle = page.getByRole("link", { name: /Synthetic Maintenance/ })
  await expect(vehicle).toContainText("Refrigerante 400 km de más")
  await expect(page.getByRole("region", { name: "Gasto de 2026" })).toContainText("130,10 €")
  await expect(page.getByRole("list", { name: "Gasto por mes de 2026" })).toContainText("marzo: 100,00 €")
  await expect(page.getByText("En total, 187,30 € en 4 mantenimientos.", { exact: true })).toBeVisible()
  await vehicle.click()
  await expect(page).toHaveURL(historyPath)
})

test("the history is grouped by year and filtered by type, with totals of what is listed", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, records })
  await loginWithPassword(page, historyPath)
  await page.getByRole("button", { name: "Rechazar analítica" }).click()
  await expect(page.getByText("4 mantenimientos, 187,30 €", { exact: true })).toBeVisible()
  await expect(year(page, "2026")).toContainText("2 mantenimientos, 130,10 €")
  await expect(year(page, "2025")).toContainText("2 mantenimientos, 57,20 €")

  const types = page.getByRole("group", { name: "Tipo de mantenimiento" })
  await types.getByRole("radio", { name: "Frenos" }).check()
  await expect(page.getByText("2 mantenimientos, 150,20 €", { exact: true })).toBeVisible()
  await expect(year(page, "2025")).toContainText("1 mantenimiento, 50,20 €")
  await expect(page.getByRole("list", { name: /^Mantenimientos de/ }).getByText("Cambio de aceite")).toHaveCount(0)

  // What cannot be loaded is not announced as chosen: the list on screen is still the one of before.
  const restore = await routeDataOperation(page, "history", (route) => route.fulfill(unavailable))
  await types.getByRole("radio", { name: "Cambio de aceite" }).check()
  await expect(page.getByRole("alert").filter({ hasText: "No se pudieron cargar" })).toBeVisible()
  await expect(types.getByRole("radio", { name: "Frenos" })).toBeChecked()
  await expect(page.getByText("2 mantenimientos, 150,20 €", { exact: true })).toBeVisible()
  await restore()
  await types.getByRole("radio", { name: "Cambio de aceite" }).check()
  await expect(page.getByText("2 mantenimientos, 37,10 €", { exact: true })).toBeVisible()

  await types.getByRole("radio", { name: "Todos" }).check()
  await expect(page.getByText("4 mantenimientos, 187,30 €", { exact: true })).toBeVisible()
})

test("updating the odometer keeps the rest of the vehicle and shows what is now overdue", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, vehicleMileage: 14000, schedules: [mileageForecast] })
  await loginWithPassword(page, historyPath)
  const forecast = page.getByRole("listitem", { name: "Refrigerante", exact: true })
  await expect(forecast).toContainText("faltan 1000 km")
  const before = (await readStoredData(request)).vehicles[0]
  const trigger = page.getByRole("button", { name: "Actualizar kilómetros" })
  await trigger.click()
  const dialog = page.getByRole("dialog", { name: "Actualizar kilómetros" })
  await expect(dialog.getByLabel("Kilómetros")).toHaveValue("14000")
  await dialog.getByLabel("Kilómetros").fill("15250")
  await dialog.getByRole("button", { name: "Guardar" }).click()
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await expect(page.getByText("15.250 km", { exact: true })).toBeVisible()
  await expect(forecast).toContainText("250 km de más")
  const saved = (await readStoredData(request)).vehicles[0]
  expect({ ...saved, updated_at: null }).toEqual({ ...before, mileage: 15250, updated_at: null })
})

test("a rejected first vehicle keeps its form open on the home page", async ({ page, request }) => {
  await resetControlledServices(request, { emptyVehicles: true })
  await loginWithPassword(page)
  await page.getByRole("main").getByRole("button", { name: "Añadir vehículo" }).click()
  const dialog = page.getByRole("dialog", { name: "Añadir vehículo" })
  await dialog.getByLabel("Marca").fill("First")
  await dialog.getByLabel("Modelo").fill("Rejected")
  await dialog.getByLabel("Año").fill("2020")
  await dialog.getByLabel("Kilómetros").fill("0")
  const restore = await routeDataOperation(page, "mutate_data", (route) => route.fulfill(rejected()))
  await dialog.getByRole("button", { name: "Añadir vehículo" }).click()
  await expect(dialog.getByRole("alert")).toContainText("No se realizó la operación")
  await expect(dialog.getByLabel("Marca")).toHaveValue("First")
  await restore()
  await dialog.getByRole("button", { name: "Añadir vehículo" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("link", { name: /First Rejected/ })).toBeVisible()
})
