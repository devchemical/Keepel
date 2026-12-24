import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { resetControlledServices } from "./support/controlled-services-config"
import { routeDataOperation } from "./support/data-api-routes"

const actions = (page: Page) => page.getByRole("button", { name: "Acciones de Synthetic Maintenance" })
const editor = (page: Page) => page.getByRole("dialog", { name: "Editar vehículo" })
const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true })

async function openVehicles(page: Page) {
  await loginWithPassword(page, "/vehicles")
  await page.getByRole("button", { name: "Rechazar analítica" }).click()
  // The page is shorter without the notice.
  await expect(page.getByRole("region", { name: "Preferencias de privacidad" })).toHaveCount(0)
}

test.beforeEach(async ({ request }) => {
  await resetControlledServices(request, { maintenance: true })
})

test("the page still answers after closing a dialog as soon as it opens from a menu", async ({ page }) => {
  await openVehicles(page)
  for (let round = 0; round < 3; round++) {
    await actions(page).click()
    // One task: the dialog closes before the menu has finished animating out.
    await item(page, "Editar").evaluate(async (element: HTMLElement) => {
      element.click()
      await new Promise(requestAnimationFrame)
      const close = [...document.querySelectorAll<HTMLElement>("dialog[open] button")].at(-1)
      if (!close) throw new Error("The dialog did not open")
      close.click()
    })
    await expect(editor(page)).toBeHidden()
  }
  await actions(page).click()
  await expect(item(page, "Editar")).toBeVisible()
})

test("a menu is operated with the keyboard and returns focus to its button", async ({ page }) => {
  await openVehicles(page)
  await actions(page).focus()
  await page.keyboard.press("ArrowDown")
  await expect(item(page, "Editar")).toBeFocused()
  await page.keyboard.press("ArrowUp")
  await expect(item(page, "Eliminar")).toBeFocused()
  await page.keyboard.press("e")
  await expect(item(page, "Editar")).toBeFocused()
  await page.keyboard.press("End")
  await expect(item(page, "Eliminar")).toBeFocused()
  await page.keyboard.press("Home")
  await expect(item(page, "Editar")).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(actions(page)).toBeFocused()
})

test("a menu stays next to its button and inside the window", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openVehicles(page)
  await actions(page).click()
  const menu = page.getByRole("menu", { name: "Acciones de Synthetic Maintenance" })
  await expect(menu).toBeVisible()
  await expect(menu).toHaveCSS("opacity", "1")
  const box = await menu.boundingBox()
  const button = await actions(page).boundingBox()
  if (!box || !button) throw new Error("The menu and its button must be visible")
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(320)
  const below = box.y - (button.y + button.height)
  const above = button.y - (box.y + box.height)
  expect(Math.max(below, above)).toBeGreaterThanOrEqual(0)
  expect(Math.max(below, above)).toBeLessThan(12)
})

test("pressing outside closes a dialog, but dragging a selection out of it does not", async ({ page }) => {
  await openVehicles(page)
  await actions(page).click()
  await item(page, "Editar").click()
  const field = await editor(page).getByLabel("Marca").boundingBox()
  if (!field) throw new Error("The field must be visible")
  await page.mouse.move(field.x + 20, field.y + 10)
  await page.mouse.down()
  await page.mouse.move(5, 5)
  await page.mouse.up()
  await expect(editor(page)).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(editor(page)).toBeHidden()
})

test("insisting with Escape does not lose a dialog whose write is in flight", async ({ page }) => {
  let release!: () => void
  const released = new Promise<void>((resolve) => (release = resolve))
  await routeDataOperation(page, "mutate_data", async (route) => {
    await released
    await route.continue()
  })
  await openVehicles(page)
  await actions(page).click()
  await item(page, "Editar").click()
  await editor(page).getByRole("button", { name: "Guardar cambios" }).click()
  // Browsers let a second Escape close a dialog without asking the page.
  for (let press = 0; press < 3; press++) await page.keyboard.press("Escape")
  await expect(editor(page)).toBeVisible()
  await expect.poll(() => editor(page).evaluate((dialog) => dialog.matches(":modal"))).toBe(true)
  release()
  await expect(editor(page)).toBeHidden()
})

test("the page behind an open dialog does not scroll or move", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await openVehicles(page)
  // Reaching the notice may have scrolled to the end, and then there is nowhere left to go.
  await page.evaluate(() => window.scrollTo(0, 0))
  const before = await page.getByRole("heading", { level: 1 }).boundingBox()
  await actions(page).click()
  await item(page, "Editar").click()
  await expect(editor(page)).toBeVisible()
  expect((await page.getByRole("heading", { level: 1, includeHidden: true }).boundingBox())?.x).toBe(before?.x)
  const position = await page.evaluate(() => window.scrollY)
  // Beside the dialog and over the content: the sidebar keeps the wheel to itself.
  await page.mouse.move(300, 200)
  await page.mouse.wheel(0, 300)
  // Scrolling is asynchronous: without this wait the page would not have moved yet in any case.
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBe(position)

  await page.keyboard.press("Escape")
  await expect(editor(page)).toBeHidden()
  await page.mouse.wheel(0, 300)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(position)
})
