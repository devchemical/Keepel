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
