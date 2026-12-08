import { expect, test } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { resetControlledServices } from "./support/controlled-services-config"
import { routeDataOperation, unavailable } from "./support/data-api-routes"

const vehicleId = "00000000-0000-4000-8000-000000000093"
const records = Array.from({ length: 53 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  vehicle_id: vehicleId,
  user_id: "00000000-0000-4000-8000-000000000051",
  type: "other",
  description: `Registro ${i}`,
  cost: 2,
  mileage: 0,
  service_date: "2026-03-08",
  notes: null,
  created_at: null,
  updated_at: null,
}))

test("history pages reach every tied record once, keep complete totals, and retain a valid page on failed navigation", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, records })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await expect(page.getByText("53 registro(s) de mantenimiento", { exact: true })).toBeVisible()
  await expect(page.getByText("Gasto total: 106,00", { exact: false })).toBeVisible()
  const seen: string[] = []
  for (let number = 1; number <= 3; number++) {
    await expect(page.getByText(`Página ${number}`, { exact: true })).toBeVisible()
    seen.push(...(await page.getByText(/^Registro \d+$/).allTextContents()))
    if (number < 3) await page.getByRole("button", { name: "Página siguiente" }).click()
  }
  expect(new Set(seen).size).toBe(53)
  expect(seen).toHaveLength(53)
  const restoreHistory = await routeDataOperation(page, "history", (route) => route.fulfill(unavailable))
  await page.getByRole("button", { name: "Página anterior" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "No se pudieron cargar" })).toBeVisible()
  await expect(page.getByText("Página 3", { exact: true })).toBeVisible()
  await expect(page.getByText("Registro 0", { exact: true })).toBeVisible()
  const failedAgain = page.waitForResponse(
    (response) => response.url().endsWith("/api/data") && response.status() === 503
  )
  await page.getByRole("button", { name: "Página anterior" }).click()
  await failedAgain
  await restoreHistory()
  await page.getByRole("button", { name: "Reintentar carga" }).click()
  await expect(page.getByText("Página 2", { exact: true })).toBeVisible()
  await expect(page.getByText("53 registro(s) de mantenimiento", { exact: true })).toBeVisible()
})

test("initial history failure never becomes empty, retry loads the page", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, records: [] })
  const restoreHistory = await routeDataOperation(page, "history", (route, args) =>
    args.vehicleId ? route.fulfill(unavailable) : route.fallback()
  )
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await expect(page.getByRole("alert").filter({ hasText: "No se pudieron cargar" })).toBeVisible()
  await expect(page.getByText("No hay registros de mantenimiento", { exact: true })).toHaveCount(0)
  await restoreHistory()
  await page.getByRole("button", { name: "Reintentar carga" }).click()
  await expect(page.getByText("No hay registros de mantenimiento", { exact: true })).toBeVisible()
  await expect(page.getByText("0 registro(s) de mantenimiento", { exact: true })).toBeVisible()
})

test("confirmed edits invalidate a later page and totals even when refresh fails, then retry reorders the first page", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, records })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Página siguiente" }).click()
  await expect(page.getByText("Página 2", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Acciones del mantenimiento Otro" }).first().click()
  await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Editar Registro de Mantenimiento", exact: true })
  await dialog.getByLabel("Descripción", { exact: true }).fill("Edited and reordered")
  await dialog.getByLabel("Costo (€)", { exact: true }).fill("10")
  await dialog.getByLabel("Fecha de Servicio", { exact: false }).fill("2026-04-01")
  // Every read of maintenance records fails: the history page and the snapshot's latest records.
  const restoreHistory = await routeDataOperation(page, "history", (route) => route.fulfill(unavailable))
  const restoreSnapshot = await routeDataOperation(page, "snapshot", (route) => route.fulfill(unavailable))
  await dialog.getByRole("button", { name: "Actualizar Mantenimiento", exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("alert").filter({ hasText: "No se pudieron cargar" })).toBeVisible()
  await expect(page.getByText("Página 2", { exact: true })).toHaveCount(0)
  await expect(page.getByText("Gasto total:", { exact: false })).toHaveCount(0)
  await expect(page.getByText(/^Registro \d+$/)).toHaveCount(0)
  await restoreHistory()
  await restoreSnapshot()
  await page.getByRole("button", { name: "Reintentar carga" }).click()
  await expect(page.getByText("Página 1", { exact: true })).toBeVisible()
  await expect(page.getByText("Edited and reordered", { exact: true })).toBeVisible()
  await expect(page.getByText("Gasto total: 114,00", { exact: false })).toBeVisible()
  await expect(page.getByText("53 registro(s) de mantenimiento", { exact: true })).toBeVisible()
})

for (const timezoneId of ["America/Los_Angeles", "Pacific/Kiritimati"]) {
  test(`recent activity preserves calendar days and distinguishes zero from missing cost in ${timezoneId}`, async ({
    browser,
    request,
  }) => {
    await resetControlledServices(request, {
      maintenance: true,
      records: [
        { ...records[0], cost: 0, service_date: "2026-03-08" },
        { ...records[1], cost: null, mileage: null, service_date: "2026-03-07" },
      ],
    })
    const context = await browser.newContext({ timezoneId })
    const page = await context.newPage()
    await loginWithPassword(page)
    const recent = page
      .locator('[data-slot="card"]')
      .filter({ has: page.getByText("Actividad Reciente", { exact: true }) })
    await expect(recent.getByText("0,00 €", { exact: true })).toBeVisible()
    await expect(recent.getByText("—", { exact: true })).toBeVisible()
    await expect(recent.getByText("8 mar 2026", { exact: true })).toBeVisible()
    await expect(recent.getByText("7 mar 2026", { exact: true })).toBeVisible()
    await page.goto(`/vehicles/${vehicleId}/maintenance`)
    await expect(page.getByText("0,00 €", { exact: true })).toBeVisible()
    await expect(page.getByText("0 km", { exact: true })).toHaveCount(2)
    await expect(page.getByText("—", { exact: true })).toHaveCount(2)
    await context.close()
  })
}
