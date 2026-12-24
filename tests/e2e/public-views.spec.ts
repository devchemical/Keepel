import { expect, test } from "@playwright/test"
import { resetControlledServices } from "./support/controlled-services-config"
import { loginWithPassword } from "./support/auth"

test.beforeEach(async ({ request }) => {
  await resetControlledServices(request)
})

test("the landing page shows an example that leads nowhere and two ways in", async ({ page }) => {
  await page.goto("/")

  const main = page.getByRole("main")
  await expect(main.getByRole("heading", { level: 1, name: "Sabrás qué le toca a tu coche" })).toBeVisible()
  await expect(main.getByRole("list", { name: "Vehículos" }).getByRole("listitem")).toHaveCount(3)
  await expect(main.getByText("12 días de retraso")).toBeVisible()
  const destinations = await main.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")))
  expect(new Set(destinations)).toEqual(new Set(["/auth/signup", "/auth/login"]))
})

for (const [path, title] of [
  ["/auth/login", "Entrar"],
  ["/auth/signup", "Crear cuenta"],
  ["/auth/signup-success", "Confirma tu email"],
  ["/auth/forgot-password", "Recuperar la contraseña"],
  ["/auth/forgot-password/sent", "Mira tu correo"],
  ["/auth/reset-password", "El enlace ya no sirve"],
  ["/auth/reset-password?token=t", "Elige otra contraseña"],
  ["/auth/error?error=access_denied", "No se pudo entrar"],
] as const) {
  test(`${path} is named after its only main heading`, async ({ page }) => {
    await page.goto(path)

    await expect(page).toHaveTitle(`${title} - Keepel`)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText([title])
  })
}

test("an address that does not exist says so in Spanish and offers a way back", async ({ page }) => {
  const response = await page.goto("/no-existe")

  expect(response?.status()).toBe(404)
  await expect(page).toHaveTitle("Página no encontrada - Keepel")
  await expect(page.getByRole("heading", { level: 1, name: "Esta página no existe" })).toBeVisible()
  await page.getByRole("main").getByRole("link", { name: "Ir a inicio" }).click()
  await expect(page).toHaveURL(/\/$/)
})

test("a missing page keeps one frame for someone with a session", async ({ page }) => {
  await loginWithPassword(page)
  for (const path of ["/no-existe", "/vehicles/one/two/three"]) {
    await page.goto(path)
    await expect(page.getByRole("heading", { level: 1, name: "Esta página no existe" })).toBeVisible()
    await expect(page.getByRole("main")).toHaveCount(1)
    await expect(page.getByRole("banner").getByRole("link", { name: "Crear cuenta" })).toHaveCount(0)
  }
})
