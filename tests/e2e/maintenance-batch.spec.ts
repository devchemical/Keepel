import { expect, test } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { readStoredData, resetControlledServices } from "./support/controlled-services-config"
import { addMaintenanceDialog, logOut, openAddMaintenance } from "./support/shell"
import { loseMaintenanceResponses, rejected, routeDataOperation, unavailable } from "./support/data-api-routes"

const vehicleId = "00000000-0000-4000-8000-000000000093"
test("partial maintenance rows stay visible and block the entire batch until corrected", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Agregar Primer Mantenimiento" }).click()
  const dialog = addMaintenanceDialog(page)
  await dialog.getByRole("combobox").first().selectOption({ label: "Cambio de Aceite" })
  await dialog.getByLabel("Coste (€)").first().fill("0")
  await dialog.getByRole("button", { name: "Añadir otro trabajo" }).click()
  await dialog.getByLabel("Pieza o marca").nth(1).fill("Fila parcial que no se debe perder")
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog.getByRole("alert")).toContainText("Trabajo 2")
  await expect(dialog.getByLabel("Pieza o marca").nth(1)).toHaveValue("Fila parcial que no se debe perder")
  expect((await readStoredData(request)).records).toEqual([])
  await dialog.getByRole("combobox").nth(1).selectOption({ label: "Otro" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("2 registro(s) de mantenimiento")).toBeVisible()
  await expect(page.getByText("0,00 €", { exact: true })).toBeVisible()
  const saved = await readStoredData(request)
  expect(saved.records).toHaveLength(2)
  expect(saved.records[0]).toMatchObject({ cost: 0, mileage: null, description: null })
  expect(saved.records[1]).toMatchObject({ cost: null, description: "Fila parcial que no se debe perder" })
})

for (const action of ["Comprobar resultado", "Reintentar misma operación"]) {
  test(`an unconfirmed write keeps its operation identity when choosing ${action}`, async ({ page, request }) => {
    await resetControlledServices(request, { maintenance: true })
    const lost = await loseMaintenanceResponses(page)
    await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
    const dialog = await openAddMaintenance(page)
    await dialog.getByRole("combobox").first().selectOption({ label: "Cambio de Aceite" })
    await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
    await expect(dialog.getByRole("alert")).toContainText("Resultado pendiente de confirmar")
    await expect(dialog.getByRole("combobox").first()).toBeDisabled()
    const uncertain = await readStoredData(request)
    expect(uncertain.records).toHaveLength(1)
    expect(lost.attempts).toHaveLength(1)
    lost.restore()
    await dialog.getByRole("button", { name: action, exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText("1 registro(s) de mantenimiento")).toBeVisible()
    const confirmed = await readStoredData(request)
    expect(confirmed.records).toHaveLength(1)
    expect(new Set(lost.attempts).size).toBe(1)
    expect(lost.attempts).toHaveLength(action === "Comprobar resultado" ? 1 : 2)
  })
}

test("explicit forecast completion links the selected performed row after an empty row is omitted", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  const dialog = await openAddMaintenance(page)
  await dialog.getByRole("button", { name: "Añadir otro trabajo" }).click()
  const completes = dialog.getByRole("checkbox", { name: "Completa la previsión del 1 de enero de 2026" })
  await expect(completes).toHaveCount(0)
  await dialog.getByRole("combobox").nth(1).selectOption({ label: "Cambio de Aceite" })
  await completes.check()
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog).toBeHidden()
  const saved = await readStoredData(request)
  expect(saved.records).toHaveLength(1)
  expect(saved.forecast).toMatchObject({ status: "completed", completed_record_id: saved.records[0].id })
})

test("an in-flight batch survives reload with its original reference, calendar day and completion mapping", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true })
  const lost = await loseMaintenanceResponses(page)
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let operationId = ""
  let submitted!: () => void
  const started = new Promise<void>((resolve) => {
    submitted = resolve
  })
  const attempts: string[] = []
  await routeDataOperation(page, "create_maintenance_batch", async (route, args) => {
    operationId = String(args.p_operation_id)
    attempts.push(operationId)
    submitted()
    await gate
    await route.fetch()
    await route.fulfill(unavailable).catch(() => {})
  })
  const dialog = await openAddMaintenance(page)
  await dialog.getByLabel("Fecha", { exact: true }).fill("2026-03-08")
  await dialog.getByRole("button", { name: "Añadir otro trabajo" }).click()
  await dialog.getByRole("combobox").nth(1).selectOption({ label: "Cambio de Aceite" })
  await dialog.getByRole("checkbox", { name: "Completa la previsión del 1 de enero de 2026" }).check()
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await started
  try {
    await page.reload()
    await expect(page.getByText(`Referencia: ${operationId}`, { exact: true })).toBeVisible()
    await openAddMaintenance(page)
    await expect(dialog.getByLabel("Fecha", { exact: true })).toHaveValue("2026-03-08")
    await expect(dialog.getByRole("combobox").first()).toBeDisabled()
    await expect(dialog.getByRole("combobox").first().locator("option:checked")).toHaveText("Cambio de Aceite")
    await expect(dialog.getByRole("checkbox", { name: /Completa la previsión/ })).toBeChecked()
    await expect(dialog.getByRole("button", { name: "Reintentar misma operación", exact: true })).toBeVisible()
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click()
    await expect(dialog).toBeHidden()
    await page.getByRole("button", { name: "Comprobar resultado", exact: true }).click()
    await expect(page.getByText(`Referencia: ${operationId}`, { exact: true })).toBeVisible()
  } finally {
    release()
  }
  await expect.poll(async () => (await readStoredData(request)).records.length).toBe(1)
  lost.restore()
  await page.goto("/vehicles")
  await expect(page.getByText(`Referencia: ${operationId}`, { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Comprobar resultado", exact: true }).click()
  await expect(page.getByText(`Referencia: ${operationId}`, { exact: true })).toHaveCount(0)
  const saved = await readStoredData(request)
  expect(attempts).toEqual([operationId])
  expect(saved.records).toHaveLength(1)
  expect(saved.records[0]).toMatchObject({ service_date: "2026-03-08", type: "oil_change" })
  expect(saved.forecast).toMatchObject({ status: "completed", completed_record_id: saved.records[0].id })
})

test("unknown batch returns only to its account after auth invalidation and another account", async ({
  page,
  request,
  context,
}) => {
  await resetControlledServices(request, { maintenance: true })
  const lost = await loseMaintenanceResponses(page)
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Agregar Primer Mantenimiento" }).click()
  const dialog = addMaintenanceDialog(page)
  await dialog.getByRole("combobox").first().selectOption({ label: "Otro" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog.getByRole("alert")).toContainText("Resultado pendiente de confirmar")
  const attempts = [...lost.attempts]
  const reference = `Referencia: ${attempts[0]}`
  await context.clearCookies()
  await page.evaluate(() => {
    const channel = new BroadcastChannel("keepel-auth-invalidation")
    // eslint-disable-next-line unicorn/require-post-message-target-origin
    channel.postMessage({ type: "auth-invalidated" })
    channel.close()
  })
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await page.goto("/auth/login?redirect=/vehicles")
  await page.getByLabel("Email").fill("other@keepel.test")
  await page.getByLabel("Contraseña").fill("correct-horse")
  await page.getByRole("button", { name: "Iniciar Sesión", exact: true }).click()
  await expect(page.getByText("Hola, Ada Driver", { exact: true })).toBeAttached()
  await expect(page.getByText(reference, { exact: true })).toHaveCount(0)
  await logOut(page)
  await expect(page).toHaveURL(/\/auth\/login$/)
  await loginWithPassword(page, "/vehicles")
  await expect(page.getByText(reference, { exact: true })).toBeVisible()
  lost.restore()
  await page.getByRole("button", { name: "Comprobar resultado", exact: true }).click()
  await expect(page.getByText(reference, { exact: true })).toHaveCount(0)
  expect(lost.attempts).toEqual(attempts)
})

test("a native batch rejection leaves the editor available for a corrected operation", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  const stopRejecting = await routeDataOperation(page, "create_maintenance_batch", (route) =>
    route.fulfill(rejected("23514"))
  )
  await page.getByRole("button", { name: "Agregar Primer Mantenimiento" }).click()
  const dialog = addMaintenanceDialog(page)
  await dialog.getByRole("combobox").first().selectOption({ label: "Otro" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog.getByRole("alert")).toContainText("No se pudo guardar")
  await expect(dialog.getByRole("combobox").first()).toBeEnabled()
  await stopRejecting()
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog).toBeHidden()
  expect((await readStoredData(request)).records).toHaveLength(1)
})

test("a batch is not submitted when its original reference cannot be journaled", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true })
  const batches: string[] = []
  await routeDataOperation(page, "create_maintenance_batch", async (route, args) => {
    batches.push(String(args.p_operation_id))
    await route.fallback()
  })
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("keepel-pending-data-v1:"))
        throw new DOMException("Controlled storage failure", "QuotaExceededError")
      original.call(this, key, value)
    }
  })
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Agregar Primer Mantenimiento" }).click()
  const dialog = addMaintenanceDialog(page)
  await dialog.getByRole("combobox").first().selectOption({ label: "Otro" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog.getByText("No se pudo guardar la referencia", { exact: false })).toBeVisible()
  await expect(dialog.getByRole("combobox").first()).toBeEnabled()
  const saved = await readStoredData(request)
  expect(batches).toEqual([])
  expect(saved.records).toEqual([])
})

test("an unreadable journal blocks replacement and restores the original when storage returns", async ({
  page,
  request,
}) => {
  await resetControlledServices(request, { maintenance: true })
  const lost = await loseMaintenanceResponses(page)
  await loginWithPassword(page, `/vehicles/${vehicleId}/maintenance`)
  await page.getByRole("button", { name: "Agregar Primer Mantenimiento" }).click()
  const dialog = addMaintenanceDialog(page)
  await dialog.getByRole("combobox").first().selectOption({ label: "Otro" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog.getByRole("alert")).toContainText("Resultado pendiente de confirmar")
  const attempts = [...lost.attempts]
  await page.addInitScript(() => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = function (key) {
      if (key.startsWith("keepel-pending-data-v1:") && sessionStorage.getItem("deny-journal") === "true")
        throw new DOMException("Controlled read failure", "SecurityError")
      return original.call(this, key)
    }
  })
  await page.evaluate(() => sessionStorage.setItem("deny-journal", "true"))
  await page.reload()
  await expect(page.getByText("No se pudieron conservar o recuperar", { exact: false })).toBeVisible()
  await openAddMaintenance(page)
  await dialog.getByRole("combobox").first().selectOption({ label: "Otro" })
  await dialog.getByRole("button", { name: "Guardar mantenimiento", exact: true }).click()
  await expect(dialog.getByText("No se pudo guardar la referencia", { exact: false })).toBeVisible()
  expect(lost.attempts).toEqual(attempts)
  await page.evaluate(() => sessionStorage.setItem("deny-journal", "false"))
  await page.reload()
  await expect(page.getByText(`Referencia: ${attempts[0]}`, { exact: true })).toBeVisible()
  lost.restore()
  await page.getByRole("button", { name: "Comprobar resultado", exact: true }).click()
  await expect(page.getByText(`Referencia: ${attempts[0]}`, { exact: true })).toHaveCount(0)
})
