import type { Page } from "@playwright/test"

/** The one dialog that adds maintenance, opened from the view on a wide window or the floating bar on a phone. */
export async function openAddMaintenance(page: Page) {
  await page.getByRole("button", { name: "Añadir mantenimiento", exact: true }).first().click()
  return addMaintenanceDialog(page)
}

export function addMaintenanceDialog(page: Page) {
  return page.getByRole("dialog", { name: "Añadir mantenimiento", exact: true })
}

export async function openNewForecast(page: Page) {
  const dialog = await openAddMaintenance(page)
  await dialog.getByRole("radio", { name: "Está por hacer" }).check()
  return dialog
}

export function accountTrigger(page: Page) {
  return page.getByRole("button", { name: /^Cuenta de / })
}

export async function openAccountMenu(page: Page) {
  await accountTrigger(page).click()
  return page.getByRole("menu", { name: /^Cuenta de / })
}

export async function logOut(page: Page) {
  const menu = await openAccountMenu(page)
  await menu.getByRole("menuitem", { name: "Cerrar sesión" }).click()
}
