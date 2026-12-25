import { expect, test } from "@playwright/test"
import { callTool, connectMcp } from "../support/mcp-client"
import { loginWithPassword } from "./support/auth"
import { APP_URL, readStoredData, resetControlledServices } from "./support/controlled-services-config"

const ENDPOINT = `${APP_URL}/api/mcp`
const SYNTHETIC_VEHICLE_ID = "00000000-0000-4000-8000-000000000093"
const SYNTHETIC_FORECAST_ID = "00000000-0000-4000-8000-000000000094"

test("an agent with a token from the page records maintenance that the application then shows", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true })
  await loginWithPassword(page, "/account/tokens")
  await page.getByLabel("Nombre").fill("Claude")
  await page.getByLabel("Permiso").selectOption("write")
  await page.getByRole("button", { name: "Crear token" }).click()
  const token = await page.getByLabel("Token «Claude»").inputValue()

  const agent = await connectMcp({ url: ENDPOINT, token })
  const { data: list } = await callTool(agent, "listar_vehiculos")
  expect(list.vehicles).toMatchObject([{ id: SYNTHETIC_VEHICLE_ID, make: "Synthetic" }])
  const { data: saved } = await callTool(agent, "registrar_mantenimiento", {
    vehicle_id: SYNTHETIC_VEHICLE_ID,
    service_date: "2026-01-15",
    mileage: 42_000,
    services: [{ type: "oil_change", description: "Apuntado por un agente", cost: 89.9 }],
    completion: { scheduled_service_id: SYNTHETIC_FORECAST_ID, service_index: 0 },
  })
  expect(saved).toMatchObject({ status: "saved", vehicle: { mileage: 42_000 } })
  const stored = await readStoredData(request)
  expect(stored.records).toHaveLength(1)
  expect(stored.forecast.status).toBe("completed")

  await page.goto(`/vehicles/${SYNTHETIC_VEHICLE_ID}/maintenance`)
  await expect(page.getByText("Apuntado por un agente").first()).toBeVisible()
})

test("without a token there is nothing, not even with the session of the browser", async ({ page, request }) => {
  await resetControlledServices(request)
  await loginWithPassword(page)

  const response = await page.request.post(ENDPOINT, { data: { jsonrpc: "2.0", id: 1, method: "tools/list" } })
  expect(response.status()).toBe(401)
  expect(response.headers()["www-authenticate"]).toMatch(/^Bearer/)
})
