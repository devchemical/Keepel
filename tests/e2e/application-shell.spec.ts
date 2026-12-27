import { expect, test, type Locator, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { resetControlledServices } from "./support/controlled-services-config"
import { routeDataOperation } from "./support/data-api-routes"
import { accountTrigger, addMaintenanceDialog, logOut, openAccountMenu } from "./support/shell"

const vehicleId = "00000000-0000-4000-8000-000000000093"
const historyPath = `/vehicles/${vehicleId}/maintenance`

function shellNavigation(page: Page) {
  return page.getByRole("navigation", { name: "Navegación principal" })
}

/** The last one in the document; a view may offer the same action in its content. */
function floatingAdd(page: Page) {
  return page.getByRole("button", { name: "Añadir mantenimiento", exact: true }).last()
}

async function bottom(element: Locator) {
  const { y, height } = (await element.boundingBox()) ?? { y: Infinity, height: 0 }
  return y + height
}

async function rejectAnalytics(page: Page) {
  await page.getByRole("button", { name: "Rechazar analítica" }).click()
  await expect(page.getByRole("region", { name: "Preferencias de privacidad" })).toBeHidden()
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test.beforeEach(async ({ request }) => {
  await resetControlledServices(request, { maintenance: true })
})

test("public and guest surfaces stay outside the authenticated shell", async ({ page }) => {
  for (const path of ["/", "/auth/login", "/auth/signup", "/privacidad"]) {
    await page.goto(path)
    await expect(page.getByRole("contentinfo")).toBeVisible()
    await expect(shellNavigation(page)).toHaveCount(0)
  }
})

test("the shell persists across private views and Privacy", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await loginWithPassword(page)
  await rejectAnalytics(page)

  await expect(page.getByRole("heading", { level: 1, name: "Sin previsiones" })).toBeVisible()
  await expect(shellNavigation(page).getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("main")).toHaveCount(1)
  await expect(page.getByRole("contentinfo")).toHaveCount(0)

  // The mark is lost if the shell mounts again.
  await page.getByRole("banner").evaluate((element) => element.setAttribute("data-same", ""))
  const sameShell = page.locator("header[data-same]")

  await shellNavigation(page).getByRole("link", { name: "Vehículos" }).click()
  await expect(page).toHaveURL(/\/vehicles$/)
  await expect(page.getByRole("heading", { level: 1, name: "Vehículos" })).toBeVisible()
  await expect(shellNavigation(page).getByRole("link", { name: "Vehículos" })).toHaveAttribute("aria-current", "page")
  await expect(shellNavigation(page).getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current")
  await expect(sameShell).toBeVisible()

  await page.getByRole("link", { name: "Synthetic Maintenance" }).click()
  await expect(page).toHaveURL(historyPath)
  await expect(page.getByRole("heading", { level: 1, name: "Synthetic Maintenance" })).toBeVisible()
  await expect(shellNavigation(page).getByRole("link", { name: "Vehículos" })).toHaveAttribute("aria-current", "page")

  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Privacidad" }).click()
  await expect(page).toHaveURL(/\/privacidad$/)
  await expect(page.getByRole("heading", { level: 1, name: "Política de Privacidad y Cookies" })).toBeVisible()
  const menu = await openAccountMenu(page)
  await expect(menu.getByText("Hola, Ada Driver", { exact: true })).toBeVisible()
  await expect(menu.getByRole("menuitem", { name: "Privacidad" })).toHaveAttribute("aria-current", "page")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("main")).toHaveCount(1)
  await expect(page.getByRole("contentinfo")).toHaveCount(0)
  await expect(sameShell).toBeVisible()

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  // The top bar stays while the page scrolls.
  expect((await page.getByRole("banner").boundingBox())?.y).toBe(0)
  await shellNavigation(page).getByRole("link", { name: "Inicio" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Sin previsiones" })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test("a private view keeps the shell while its data loads", async ({ page }) => {
  await loginWithPassword(page)
  let releaseVehicles!: () => void
  const vehiclesHeld = new Promise<void>((resolve) => {
    releaseVehicles = resolve
  })
  await routeDataOperation(page, "snapshot", async (route) => {
    await vehiclesHeld
    await route.continue()
  })

  await page.goto("/vehicles")
  const loading = page.getByRole("status", { name: "Cargando vehículos" })
  await expect(loading).toBeVisible()
  await expect(page.getByRole("main").getByRole("status", { name: "Cargando vehículos" })).toBeVisible()
  await expect(shellNavigation(page)).toBeVisible()

  releaseVehicles()
  await expect(page.getByText("Synthetic Maintenance", { exact: true })).toBeVisible()
  await expect(shellNavigation(page)).toBeVisible()
})

test("external session loss on Privacy keeps the policy in its public layout", async ({ page, context }) => {
  await loginWithPassword(page)
  await page.goto("/privacidad")
  await expect(shellNavigation(page)).toBeVisible()

  await context.clearCookies()
  const otherTab = await context.newPage()
  await otherTab.goto("/auth/login")
  await otherTab.evaluate(() => {
    const channel = new BroadcastChannel("keepel-auth-invalidation")
    // eslint-disable-next-line unicorn/require-post-message-target-origin
    channel.postMessage({ type: "auth-invalidated" })
    channel.close()
  })

  await expect(shellNavigation(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/privacidad$/)
  await expect(page.getByRole("heading", { level: 1, name: "Política de Privacidad y Cookies" })).toBeVisible()
  await expect(page.getByRole("contentinfo")).toBeVisible()
})

test("logging out from Privacy returns to login", async ({ page }) => {
  await loginWithPassword(page, "/privacidad")
  await rejectAnalytics(page)
  await logOut(page)
  await expect(page).toHaveURL(/\/auth\/login$/)
  await expect(shellNavigation(page)).toHaveCount(0)
})

test.describe("phone width with touch", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })

  test("the floating bar navigates and stays at hand while the page scrolls", async ({ page }) => {
    await loginWithPassword(page)
    await page.getByRole("button", { name: "Rechazar analítica" }).tap()
    expect(await horizontalOverflow(page)).toBe(0)

    const add = floatingAdd(page)
    // Until the data arrives, the end of the page is not where it will be.
    await expect(page.getByRole("region", { name: "Últimos mantenimientos" })).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    await expect(page.getByRole("banner")).not.toBeInViewport()
    await expect(shellNavigation(page)).toBeInViewport({ ratio: 1 })
    await expect(add).toBeInViewport({ ratio: 1 })
    // At the end of the page nothing is left under the bar.
    const bar = await shellNavigation(page).boundingBox()
    const content = await page
      .getByRole("main")
      .evaluate((main) => main.getBoundingClientRect().bottom - parseFloat(getComputedStyle(main).paddingBottom))
    expect(content).toBeLessThanOrEqual(bar?.y ?? 0)

    await shellNavigation(page).getByRole("link", { name: "Vehículos" }).tap()
    await expect(page).toHaveURL(/\/vehicles$/)
    await expect(shellNavigation(page).getByRole("link", { name: "Vehículos" })).toHaveAttribute("aria-current", "page")
    expect(await horizontalOverflow(page)).toBe(0)

    await add.tap()
    await expect(addMaintenanceDialog(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(addMaintenanceDialog(page)).toBeHidden()
    await expect(add).toBeFocused()
  })

  test("the consent banner and the notices stand on the floating bar", async ({ page }) => {
    await loginWithPassword(page, "/vehicles")
    const bar = async () => (await shellNavigation(page).boundingBox())?.y ?? 0
    const banner = page.getByRole("region", { name: "Preferencias de privacidad" })
    expect(await bottom(banner)).toBeLessThanOrEqual(await bar())
    await shellNavigation(page).getByRole("link", { name: "Inicio" }).tap()
    await expect(page.getByRole("heading", { level: 1, name: "Sin previsiones" })).toBeVisible()
    await page.getByRole("button", { name: "Rechazar analítica" }).tap()

    await floatingAdd(page).tap()
    await addMaintenanceDialog(page).getByLabel("Qué se ha hecho").selectOption({ label: "Otro" })
    await addMaintenanceDialog(page).getByRole("button", { name: "Guardar mantenimiento" }).tap()
    const toast = page.locator("[data-sonner-toast]")
    await expect(toast).toBeVisible()
    await expect.poll(() => bottom(toast)).toBeLessThanOrEqual(await bar())
  })

  test("the account menu hands off to cookie preferences and takes focus back", async ({ page }) => {
    await loginWithPassword(page, "/privacidad")
    await page.getByRole("button", { name: "Rechazar analítica" }).tap()
    expect(await horizontalOverflow(page)).toBe(0)
    const menu = await openAccountMenu(page)
    await menu.getByRole("menuitem", { name: "Configurar cookies" }).tap()
    await expect(page.getByRole("heading", { name: "Preferencias de privacidad" })).toBeVisible()
    await expect(menu).toBeHidden()
    await expect(page.getByRole("dialog")).toHaveCount(1)
    expect(await page.evaluate(() => document.activeElement?.closest("dialog") !== null)).toBe(true)
    await page.keyboard.press("Escape")
    await expect(page.getByRole("heading", { name: "Preferencias de privacidad" })).toBeHidden()
    await expect(accountTrigger(page)).toBeFocused()
  })
})
