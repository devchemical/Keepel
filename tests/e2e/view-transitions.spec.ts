import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { openAccountMenu } from "./support/shell"
import { resetControlledServices } from "./support/controlled-services-config"

const golf = { id: "00000000-0000-4000-8000-000000000095", make: "Volkswagen", model: "Golf", license_plate: "1234BCD" }
const GOLF_VIEW = `/vehicles/${golf.id}/maintenance`

/** Notes the names that take part in each view transition, before and after, and what moves in it. */
async function watchTransitions(page: Page) {
  await page.addInitScript(() => {
    const seen: string[][] = []
    Object.assign(window, { viewTransitions: seen })
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      const transition = start(update)
      void transition.ready.then(
        () =>
          seen.push(
            document.getAnimations().flatMap((animation) => {
              const effect = animation.effect as KeyframeEffect
              if (!effect.pseudoElement?.startsWith("::view-transition-")) return []
              const moves = effect
                .getKeyframes()
                .some(
                  (frame) => "width" in frame || ("translate" in frame && !/^(none|0(px)?)$/.test(`${frame.translate}`))
                )
              return [effect.pseudoElement, ...(moves ? [`${effect.pseudoElement} moves`] : [])]
            })
          ),
        () => undefined
      )
      return transition
    }
  })
}

const transitions = (page: Page) =>
  page.evaluate(() => (window as unknown as { viewTransitions: string[][] }).viewTransitions.flat())
const forgetTransitions = (page: Page) =>
  page.evaluate(() => void ((window as unknown as { viewTransitions: string[][] }).viewTransitions.length = 0))
const settled = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === "running").length))
    .toBe(0)

test.beforeEach(async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true, otherVehicles: [golf] })
  await watchTransitions(page)
})

test("a vehicle keeps its name and plate from one view to the next, which opens at the top", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 })
  await loginWithPassword(page)
  const lane = page.getByRole("list", { name: "Vehículos" }).getByRole("link", { name: /Volkswagen Golf/ })
  await lane.scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await settled(page)
  await forgetTransitions(page)

  await lane.click()
  await page.waitForURL(GOLF_VIEW)
  await expect(page.getByRole("heading", { level: 1, name: "Volkswagen Golf" })).toBeVisible()
  await expect
    .poll(() => transitions(page))
    .toEqual(
      expect.arrayContaining([
        `::view-transition-group(vehicle-name-${golf.id}) moves`,
        `::view-transition-group(vehicle-plate-${golf.id}) moves`,
      ])
    )
  expect(await page.evaluate(() => scrollY)).toBe(0)

  // React writes `r-…` in place of a name that is not valid, and later fails to find it.
  expect((await transitions(page)).filter((name) => name.includes("(r-"))).toEqual([])
  expect((await transitions(page)).some((name) => name.includes("(page-vehicles-"))).toBe(true)

  // What stays over the page does not take part.
  expect((await transitions(page)).filter((name) => name.includes("(top-bar)"))).toEqual([])
})

test("without movement, a view only fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await loginWithPassword(page)
  await settled(page)
  await forgetTransitions(page)
  await page.getByRole("navigation").getByRole("link", { name: "Vehículos" }).first().click()
  await expect(page.getByRole("heading", { level: 1, name: "Vehículos" })).toBeVisible()
  await expect.poll(async () => (await transitions(page)).length).toBeGreaterThan(0)
  expect((await transitions(page)).filter((name) => name.endsWith(" moves"))).toEqual([])
})

test("nothing is painted over an open dialog or menu, and the theme changes as one picture", async ({ page }) => {
  await loginWithPassword(page)
  const names = () =>
    page.evaluate(() => [
      ...new Set([...document.querySelectorAll("*")].map((element) => getComputedStyle(element).viewTransitionName)),
    ])
  expect(await names()).toContain("top-bar")

  await page.getByRole("button", { name: "Añadir vehículo" }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  expect(await names()).toEqual(["none"])
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  await openAccountMenu(page)
  expect((await names()).filter((name) => name !== "root")).toEqual(["none"])
  await settled(page)
  await forgetTransitions(page)
  await page.getByRole("menuitemradio", { name: "Oscuro" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await expect.poll(() => transitions(page)).toContain("::view-transition-new(root)")
  // React also names the groups that it leaves out; only an image is seen.
  const images = (await transitions(page)).filter((name) => /-(old|new)\(/.test(name))
  expect(images.filter((name) => !name.includes("(root)"))).toEqual([])
  await expect(page.locator("html")).not.toHaveAttribute("data-theme-swap")
})

/** Writes and presses as the browser starts to capture the page, when React answers no event until it has updated it. */
async function duringNextCapture(page: Page, action: { write?: string; press: string }) {
  await page.evaluate(({ write, press }) => {
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      document.startViewTransition = start
      const transition = start(update)
      if (write) document.execCommand("insertText", false, write)
      document.querySelector<HTMLElement>(press)?.click()
      return transition
    }
    // Without React, the browser would follow the link or send the form by loading the page again.
    Object.assign(window, { samePage: true })
  }, action)
}
const samePage = (page: Page) => page.evaluate(() => "samePage" in window)

test("a link pressed while the browser captures the page is followed without loading it again", async ({ page }) => {
  await loginWithPassword(page)
  await settled(page)
  await duringNextCapture(page, { press: 'nav a[href="/"]' })
  await page.getByRole("navigation").getByRole("link", { name: "Vehículos" }).first().click()
  await page.waitForURL("/vehicles")
  await page.waitForURL("/")
  await expect(page.getByRole("heading", { level: 1, name: "Una previsión vencida" })).toBeVisible()
  expect(await samePage(page)).toBe(true)
})

test("a form written and sent while the browser captures the page is saved whole", async ({ page, request }) => {
  const schedules = Array.from({ length: 6 }, (_, index) => ({
    id: `00000000-0000-4000-8000-00000000010${index}`,
    type: "oil_change",
    scheduled_date: "2026-01-01",
  }))
  await resetControlledServices(request, { maintenance: true, schedules })
  await loginWithPassword(page)
  const add = page.getByRole("main").getByRole("button", { name: "Añadir vehículo" })
  const dialog = page.getByRole("dialog", { name: "Añadir vehículo" })
  await add.click()
  await dialog.getByLabel("Modelo").fill("Ibiza")
  await dialog.getByLabel("Año").fill("2020")
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)
  await settled(page)

  await duringNextCapture(page, { write: "Seat", press: "dialog button[type=submit]" })
  // In one task: the list starts to grow, and before the page is captured the form is there.
  await page.getByRole("button", { name: "Ver 1 más" }).evaluate((button: HTMLElement) => {
    button.click()
    const open = [...document.querySelectorAll<HTMLElement>("main button")].find(
      ({ textContent }) => textContent === "Añadir vehículo"
    )
    open?.click()
    queueMicrotask(() => document.querySelector<HTMLElement>("dialog input")?.focus())
  })
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole("link", { name: /Seat Ibiza/ })).toBeVisible()
  expect(await samePage(page)).toBe(true)
})
