import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { resetControlledServices } from "./support/controlled-services-config"
import { commitThenLoseResponse, routeDataOperation } from "./support/data-api-routes"

// D1 — an editor is frozen and reset only by the operation it submitted. Unrelated editors stay
// usable; the data owner's `conflictsWith` guard is the only app-wide protection.

/** Leaves one committed vehicle edit whose response was lost, so the operation stays unknown. */
async function leaveVehicleEditUnknown(page: Page) {
  const stopLosing = await routeDataOperation(page, "mutate_data", commitThenLoseResponse)
  await page.getByRole("button", { name: "Acciones de Synthetic Maintenance" }).click()
  await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
  const editDialog = page.getByRole("dialog", { name: "Editar Vehículo", exact: true })
  await editDialog.getByLabel("Marca", { exact: false }).fill("Uncertain")
  await editDialog.getByRole("button", { name: "Actualizar Vehículo" }).click()
  await expect(editDialog.getByRole("status")).toContainText("Resultado pendiente de confirmar")
  await stopLosing()
  await page.keyboard.press("Escape")
  await expect(editDialog).toBeHidden()
}

async function openAddVehicle(page: Page) {
  await page.getByRole("button", { name: "Agregar Vehículo", exact: true }).click()
  return page.getByRole("dialog", { name: "Agregar Nuevo Vehículo", exact: true })
}

test("confirming an unrelated unresolved operation keeps another editor's draft", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true })
  await loginWithPassword(page, "/vehicles")
  await leaveVehicleEditUnknown(page)
  const addDialog = await openAddVehicle(page)
  await addDialog.getByLabel("Marca", { exact: false }).fill("Draft")
  await addDialog.getByRole("button", { name: "Comprobar resultado", exact: true }).click()
  await expect(page.getByText("Uncertain Maintenance", { exact: true })).toBeVisible()
  await expect(addDialog.getByRole("status").filter({ hasText: "Resultado pendiente" })).toHaveCount(0)
  await expect(addDialog).toBeVisible()
  await expect(addDialog.getByLabel("Marca", { exact: false })).toHaveValue("Draft")
  await expect(addDialog.getByLabel("Marca", { exact: false })).toBeEnabled()
})

test("an unrelated editor stays usable while another operation is unknown", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true })
  await loginWithPassword(page, "/vehicles")
  await leaveVehicleEditUnknown(page)
  const addDialog = await openAddVehicle(page)
  await expect(addDialog.getByRole("status")).toContainText("Resultado pendiente de confirmar")
  await addDialog.getByLabel("Marca", { exact: false }).fill("Second")
  await addDialog.getByLabel("Modelo", { exact: false }).fill("Usable")
  await addDialog.getByLabel("Año", { exact: false }).click()
  await page.getByRole("option", { name: String(new Date().getFullYear()), exact: true }).click()
  await addDialog.getByLabel("Kilometraje Actual", { exact: true }).fill("0")
  await addDialog.getByRole("button", { name: "Agregar Vehículo", exact: true }).click()
  await expect(addDialog).toBeHidden()
  await expect(page.getByText("Second Usable", { exact: true })).toBeVisible()
  await expect(page.getByText("Resultado pendiente de confirmar", { exact: false }).first()).toBeVisible()
})
