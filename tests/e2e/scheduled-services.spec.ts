import { expect, test, type APIRequestContext, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { readStoredData, resetControlledServices } from "./support/controlled-services-config"
import { routeDataOperation, unavailable } from "./support/data-api-routes"

const vehicleId = "00000000-0000-4000-8000-000000000093"

test("editing a forecast persists zero and actual NULL clears, and cancellation removes both reminders", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true })
  await loginWithPassword(page)
  await page.getByRole("button", { name: "Acciones de Cambio de Aceite", exact: true }).click()
  await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Editar Servicio Programado" })
  await dialog.getByLabel("Fecha Programada").fill("")
  await dialog.getByLabel("Kilometraje Programado").fill("0")
  await dialog.getByRole("button", { name: "Guardar Cambios" }).click()
  await expect(dialog).toBeHidden()
  const saved = await readStoredData(request)
  expect(saved.forecast).toMatchObject({ scheduled_date: null, scheduled_mileage: 0, description: null, notes: null })
  await expect(page.getByRole("listitem", { name: "Cambio de Aceite", exact: true })).toContainText("0 km")
  await page.getByRole("button", { name: "Acciones de Cambio de Aceite", exact: true }).click()
  await page.getByRole("menuitem", { name: "Cancelar previsión", exact: true }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar previsión", exact: true }).click()
  await expect(page.getByRole("listitem", { name: "Cambio de Aceite", exact: true })).toHaveCount(0)
  await expect(page.getByText("No hay servicios programados", { exact: true })).toBeVisible()
  await expect(page.getByText("Próximos Servicios", { exact: true }).locator("../..")).toContainText("0")
  expect((await readStoredData(request)).forecast.status).toBe("cancelled")
  await page.reload()
  await expect(page.getByText("No hay servicios programados", { exact: true })).toBeVisible()
})

for (const [timezoneId, today, yesterday, horizon, outside] of [
  ["America/Los_Angeles", "2026-11-04", "2026-11-03", "2026-12-04", "2026-12-05"],
  ["Pacific/Kiritimati", "2026-11-05", "2026-11-04", "2026-12-05", "2026-12-06"],
]) {
  test.describe(`reminders in ${timezoneId}`, () => {
    test.use({ timezoneId })
    test("dashboard counter and list share local days and mileage with explicit completion", async ({
      page,
      request,
    }) => {
      const schedule = (
        id: number,
        description: string,
        scheduled_date: string | null,
        scheduled_mileage: number | null,
        status = "pending",
        completed_record_id: string | null = null
      ) => ({
        id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
        vehicle_id: vehicleId,
        user_id: "00000000-0000-4000-8000-000000000051",
        type: "oil_change",
        description,
        scheduled_date,
        scheduled_mileage,
        status,
        notes: null,
        completed_record_id,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      })
      // A completed forecast needs the record that completed it; a forecast without date or mileage
      // cannot exist (scheduled_services_requires_criterion).
      const completingRecord = "00000000-0000-4000-8000-000000000300"
      await resetControlledServices(request, {
        maintenance: true,
        vehicleMileage: 100,
        records: [
          { id: completingRecord, type: "oil_change", service_date: yesterday, created_at: "2026-01-01T00:00:00Z" },
        ],
        schedules: [
          schedule(1, "Ayer", yesterday, null),
          schedule(2, "Hoy local", today, null),
          schedule(3, "Límite", horizon, null),
          schedule(4, "Fuera", outside, null),
          schedule(5, "Umbral", outside, 100),
          schedule(6, "Sin estimación", null, 101),
          schedule(7, "Cancelado", yesterday, null, "cancelled"),
          schedule(8, "Completado", yesterday, null, "completed", completingRecord),
        ],
      })
      await page.clock.setFixedTime(new Date("2026-11-05T01:00:00Z"))
      await loginWithPassword(page)
      const list = page.getByRole("list", { name: "Previsiones" })
      await expect(list.getByRole("listitem")).toHaveCount(4)
      await expect(page.getByText("Próximos Servicios", { exact: true }).locator("../..")).toContainText("4")
      await expect(list.getByRole("listitem", { name: "Ayer", exact: true })).toContainText("Vencido")
      await expect(list.getByRole("listitem", { name: "Hoy local", exact: true })).toContainText("Hoy")
      await expect(list.getByRole("listitem", { name: "Hoy local", exact: true })).not.toContainText("Vencido")
      await expect(list.getByRole("listitem", { name: "Límite", exact: true })).toContainText("30 días")
      await expect(list.getByRole("listitem", { name: "Umbral", exact: true })).toContainText("Vencido")
      await page.getByRole("button", { name: "Acciones de Ayer", exact: true }).click()
      await page.getByRole("menuitem", { name: "Completar previsión", exact: true }).click()
      const dialog = page.getByRole("dialog", { name: "Agregar Mantenimiento" })
      await expect(dialog.getByLabel("Resolver una previsión (opcional)")).toContainText(yesterday)
      await dialog.getByLabel("Fecha de Servicio", { exact: false }).fill(yesterday)
      await dialog.getByRole("combobox").first().click()
      await page.getByRole("option", { name: "Otro", exact: true }).click()
      await dialog.getByRole("button", { name: "Agregar Mantenimiento", exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(list.getByRole("listitem")).toHaveCount(3)
      await expect(page.getByText("Próximos Servicios", { exact: true }).locator("../..")).toContainText("3")
      const saved = await readStoredData(request)
      const performed = saved.records.at(-1)
      expect(performed).toMatchObject({ type: "other", service_date: yesterday })
      expect(saved.schedules[0]).toMatchObject({ status: "completed", completed_record_id: performed.id })
      expect(saved.schedules[1].status).toBe("pending") // same type never implies completion
      await page.reload()
      await expect(page.getByRole("list", { name: "Previsiones" }).getByRole("listitem")).toHaveCount(3)
      await page.goto(`/vehicles/${vehicleId}/maintenance`)
      await expect(
        page
          .getByText(timezoneId === "America/Los_Angeles" ? "3 de noviembre de 2026" : "4 de noviembre de 2026", {
            exact: true,
          })
          .filter({ visible: true })
      ).toHaveCount(2) // the performed service and the seeded record that completed "Completado"
    })
  })
}

test("creating and editing optional criteria validates the whole form and clears every optional field", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Agregar", exact: true }).click()
  await page.getByRole("menuitem", { name: "Programar Servicio", exact: true }).click()
  let dialog = page.getByRole("dialog", { name: "Programar Servicio", exact: true })
  await dialog.getByLabel("Tipo de Servicio", { exact: false }).click()
  await page.getByRole("option", { name: "Otro", exact: true }).click()
  await dialog.getByRole("button", { name: "Programar Servicio", exact: true }).click()
  await expect(dialog.getByRole("alert")).toBeVisible()
  expect((await readStoredData(request)).schedules).toEqual([])
  await dialog.getByLabel("Kilometraje Programado").fill("0")
  await dialog.getByLabel("Descripción").fill("Criterios opcionales")
  await dialog.getByLabel("Notas", { exact: true }).fill("Una nota")
  await dialog.getByRole("button", { name: "Programar Servicio", exact: true }).click()
  await expect(dialog).toBeHidden()
  await page.goto("/")
  await expect(page.getByRole("listitem", { name: "Criterios opcionales", exact: true })).toContainText("0 km")
  await page.getByRole("button", { name: "Acciones de Criterios opcionales", exact: true }).click()
  await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
  dialog = page.getByRole("dialog", { name: "Editar Servicio Programado" })
  await dialog.getByLabel("Kilometraje Programado").fill("")
  await dialog.getByLabel("Fecha Programada").fill("2026-01-01")
  await dialog.getByLabel("Descripción").fill("")
  await dialog.getByLabel("Notas", { exact: true }).fill("")
  await dialog.getByRole("button", { name: "Guardar Cambios" }).click()
  await expect(dialog).toBeHidden()
  let saved = await readStoredData(request)
  expect(saved.schedules[0]).toMatchObject({
    scheduled_mileage: null,
    scheduled_date: "2026-01-01",
    description: null,
    notes: null,
  })
  await page.getByRole("button", { name: "Acciones de Otro", exact: true }).focus()
  await page.keyboard.press("Enter")
  await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
  await dialog.getByLabel("Fecha Programada").fill("")
  await dialog.getByRole("button", { name: "Guardar Cambios" }).click()
  await expect(dialog.getByRole("alert")).toBeVisible()
  saved = await readStoredData(request)
  expect(saved.schedules[0].scheduled_date).toBe("2026-01-01")
  await dialog.getByLabel("Kilometraje Programado").fill("0")
  await dialog.getByRole("button", { name: "Guardar Cambios" }).click()
  await expect(dialog).toBeHidden()
  saved = await readStoredData(request)
  expect(saved.schedules[0]).toMatchObject({ scheduled_mileage: 0, scheduled_date: null })
})

const ownerId = "00000000-0000-4000-8000-000000000051"
const completingRecordId = "00000000-0000-4000-8000-000000000195"
const completedForecastWarning =
  "Este registro completó la previsión de Cambio de Aceite del 1 de enero de 2026. Al eliminarlo, la previsión volverá a quedar pendiente."

async function seedCompletedForecast(request: APIRequestContext, completedRecordId: string | null) {
  await resetControlledServices(request, {
    maintenance: true,
    records: [
      {
        id: completingRecordId,
        vehicle_id: vehicleId,
        user_id: ownerId,
        type: "other",
        description: null,
        notes: null,
        cost: null,
        mileage: null,
        service_date: "2026-01-02",
        created_at: "2026-01-02T00:00:00Z",
        updated_at: "2026-01-02T00:00:00Z",
      },
    ],
    schedules: [
      {
        id: "00000000-0000-4000-8000-000000000196",
        vehicle_id: vehicleId,
        user_id: ownerId,
        type: "oil_change",
        description: null,
        scheduled_date: "2026-01-01",
        scheduled_mileage: null,
        status: completedRecordId ? "completed" : "cancelled",
        notes: null,
        completed_record_id: completedRecordId,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ],
  })
}

function waitForCompletionLookup(page: Page) {
  return page.waitForResponse(
    (response) => response.url().endsWith("/api/data") && response.request().postDataJSON()?.op === "completed_forecast"
  )
}

async function openRecordDeletion(page: Page) {
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Acciones del mantenimiento Otro" }).click()
  await page.getByRole("menuitem", { name: "Eliminar", exact: true }).click()
  return page.getByRole("dialog", { name: "Eliminar Registro de Mantenimiento", exact: true })
}

test("deleting a record that completed a forecast warns, and the forecast returns to pending", async ({
  page,
  request,
}) => {
  await seedCompletedForecast(request, completingRecordId)
  const lookup = waitForCompletionLookup(page)
  const confirmation = await openRecordDeletion(page)
  await lookup
  await expect(confirmation.getByRole("note")).toHaveText(completedForecastWarning)
  await confirmation.getByRole("button", { name: "Eliminar Registro", exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(page.getByText("No hay registros de mantenimiento", { exact: true })).toBeVisible()
  const saved = await readStoredData(request)
  expect(saved.schedules[0]).toMatchObject({ status: "pending", completed_record_id: null })
  await page.goto("/")
  await expect(
    page.getByRole("list", { name: "Previsiones" }).getByRole("listitem", { name: "Cambio de Aceite", exact: true })
  ).toContainText("Vencido")
})

test("deleting a record that completed no forecast shows no forecast warning", async ({ page, request }) => {
  await seedCompletedForecast(request, null)
  const lookup = waitForCompletionLookup(page)
  const confirmation = await openRecordDeletion(page)
  await lookup
  await expect(confirmation.getByRole("note")).toHaveCount(0)
})

test("a failed completion lookup shows no warning and does not block deletion", async ({ page, request }) => {
  await seedCompletedForecast(request, completingRecordId)
  await routeDataOperation(page, "completed_forecast", (route) => route.fulfill(unavailable))
  const lookup = waitForCompletionLookup(page)
  const confirmation = await openRecordDeletion(page)
  expect((await lookup).status()).toBe(503)
  await expect(confirmation.getByRole("note")).toHaveCount(0)
  await confirmation.getByRole("button", { name: "Eliminar Registro", exact: true }).click()
  await expect(confirmation).toBeHidden()
  const saved = await readStoredData(request)
  expect(saved.records).toEqual([])
  expect(saved.schedules[0]).toMatchObject({ status: "pending", completed_record_id: null })
})

test.describe("later forecasts", () => {
  test.use({ timezoneId: "Europe/Madrid" })
  const seedLaterForecasts = async (request: APIRequestContext) => {
    const schedule = (
      id: number,
      description: string,
      scheduled_date: string | null,
      scheduled_mileage: number | null
    ) => ({
      id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
      vehicle_id: vehicleId,
      user_id: "00000000-0000-4000-8000-000000000051",
      type: "oil_change",
      description,
      scheduled_date,
      scheduled_mileage,
      status: "pending",
      notes: null,
      completed_record_id: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    })
    await resetControlledServices(request, {
      maintenance: true,
      vehicleMileage: 100,
      schedules: [
        schedule(1, "Por kilometraje", null, 15000),
        schedule(2, "En 60 días", "2027-01-04", null),
        schedule(3, "Próxima semana", "2026-11-10", null),
      ],
    })
  }

  test("a forecast 60 days out and a mileage-only forecast are listed under Más adelante, cancellable and uncounted", async ({
    page,
    request,
  }) => {
    await seedLaterForecasts(request)
    await page.clock.setFixedTime(new Date("2026-11-05T10:00:00Z"))
    await loginWithPassword(page)
    const counter = page.getByText("Próximos Servicios", { exact: true }).locator("../..")
    const reminders = page.getByRole("list", { name: "Previsiones" })
    await expect(reminders.getByRole("listitem")).toHaveCount(1)
    await expect(reminders.getByRole("listitem")).toHaveAttribute("data-urgency", /^(overdue|today|upcoming)$/)
    await expect(counter).toContainText("1")

    const toggle = page.getByRole("button", { name: "Más adelante (2)" })
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await expect(toggle).toHaveAttribute("data-state", "collapsed")
    const later = page.getByRole("list", { name: "Más adelante" })
    await expect(later).toHaveCount(0)
    await toggle.focus()
    await page.keyboard.press("Enter")
    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await expect(toggle).toHaveAttribute("data-state", "expanded")
    await expect(later.getByRole("listitem").nth(0)).toHaveAttribute("data-urgency", "later")
    await expect(later.getByRole("listitem").nth(0)).toHaveAccessibleName("En 60 días")
    await expect(later.getByRole("listitem").nth(1)).toHaveAccessibleName("Por kilometraje")
    await expect(later.getByRole("listitem", { name: "Por kilometraje" })).toContainText("15.000 km")

    await later.getByRole("button", { name: "Acciones de En 60 días", exact: true }).click()
    await expect(page.getByRole("menuitem", { name: "Completar previsión", exact: true })).toBeVisible()
    await page.getByRole("menuitem", { name: "Cancelar previsión", exact: true }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar previsión", exact: true }).click()
    await expect(later.getByRole("listitem", { name: "En 60 días" })).toHaveCount(0)
    await later.getByRole("button", { name: "Acciones de Por kilometraje", exact: true }).click()
    await page.getByRole("menuitem", { name: "Cancelar previsión", exact: true }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar previsión", exact: true }).click()
    await expect(later).toHaveCount(0)
    await expect(page.getByRole("button", { name: /Más adelante/ })).toHaveCount(0)
    await expect(reminders.getByRole("listitem")).toHaveCount(1)
    await expect(counter).toContainText("1")

    const saved = await readStoredData(request)
    expect(saved.schedules.map((row: { status: string }) => row.status)).toEqual(["cancelled", "cancelled", "pending"])
  })
  test("completing a later forecast removes it from Más adelante and leaves the reminders and counter unchanged", async ({
    page,
    request,
  }) => {
    await seedLaterForecasts(request)
    await page.clock.setFixedTime(new Date("2026-11-05T10:00:00Z"))
    await loginWithPassword(page)
    const counter = page.getByText("Próximos Servicios", { exact: true }).locator("../..")
    const reminders = page.getByRole("list", { name: "Previsiones" })
    await expect(reminders.getByRole("listitem")).toHaveCount(1)
    await page.getByRole("button", { name: "Más adelante (2)" }).click()
    const later = page.getByRole("list", { name: "Más adelante" })
    await later.getByRole("button", { name: "Acciones de En 60 días", exact: true }).click()
    await page.getByRole("menuitem", { name: "Completar previsión", exact: true }).click()
    const dialog = page.getByRole("dialog", { name: "Agregar Mantenimiento" })
    await expect(dialog.getByLabel("Resolver una previsión (opcional)")).toContainText("2027-01-04")
    await dialog.getByRole("combobox").first().click()
    await page.getByRole("option", { name: "Otro", exact: true }).click()
    await dialog.getByRole("button", { name: "Agregar Mantenimiento", exact: true }).click()
    await expect(dialog).toBeHidden()

    await expect(later.getByRole("listitem", { name: "En 60 días" })).toHaveCount(0)
    await expect(later.getByRole("listitem")).toHaveCount(1)
    await expect(page.getByRole("button", { name: "Más adelante (1)" })).toBeVisible()
    await expect(reminders.getByRole("listitem")).toHaveCount(1)
    await expect(counter).toContainText("1")
    const saved = await readStoredData(request)
    expect(saved.schedules[1]).toMatchObject({ status: "completed", completed_record_id: saved.records[0].id })
    expect([saved.schedules[0].status, saved.schedules[2].status]).toEqual(["pending", "pending"])
  })
})
