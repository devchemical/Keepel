import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { accountTrigger, openAccountMenu } from "./support/shell"

const LIGHT_CANVAS = "rgb(243, 246, 244)"
const DARK_CANVAS = "rgb(15, 23, 42)"

const canvas = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const barColor = (page: Page, scheme: "light" | "dark") =>
  page.locator(`meta[name="theme-color"][media*="${scheme}"]`).getAttribute("content")

test("the interface follows the system theme until the person chooses one", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/auth/login")
  expect(await canvas(page)).toBe(LIGHT_CANVAS)
  await page.emulateMedia({ colorScheme: "dark" })
  expect(await canvas(page)).toBe(DARK_CANVAS)
  await expect(page.locator("html")).not.toHaveAttribute("data-theme")
})

test("a chosen theme wins over the system, arrives in the server HTML and can be undone", async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: "light" })
  await loginWithPassword(page)
  const theme = page.getByRole("group", { name: "Tema" })
  const option = (name: string) => theme.getByRole("menuitemradio", { name })
  await openAccountMenu(page)
  await expect(option("Según el sistema")).toBeChecked()

  await option("Oscuro").click()
  await expect(option("Oscuro")).toBeChecked()
  await expect.poll(() => canvas(page)).toBe(DARK_CANVAS)
  expect(await barColor(page, "light")).toBe("#1e293b")

  const response = await page.reload()
  expect(await response?.text()).toMatch(/<html[^>]*data-theme="dark"/)
  expect(await canvas(page)).toBe(DARK_CANVAS)
  await openAccountMenu(page)
  await expect(option("Oscuro")).toBeChecked()

  await option("Según el sistema").click()
  await expect.poll(() => canvas(page)).toBe(LIGHT_CANVAS)
  expect(await barColor(page, "light")).toBe("#ffffff")
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain("keepel_theme")
})

test("the theme can be changed with the keyboard on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: "light" })
  await loginWithPassword(page)
  await accountTrigger(page).focus()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("menuitemradio", { name: "Según el sistema" })).toBeFocused()
  await page.keyboard.press("O")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("menuitemradio", { name: "Oscuro" })).toBeChecked()
  await expect.poll(() => canvas(page)).toBe(DARK_CANVAS)
  await page.keyboard.press("Escape")
  await expect(accountTrigger(page)).toBeFocused()
})
