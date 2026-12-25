import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { readResetToken, resetControlledServices } from "./support/controlled-services-config"
import { openAccountMenu } from "./support/shell"

test.beforeEach(async ({ request }) => {
  await resetControlledServices(request)
})

function tokens(page: Page) {
  return page.getByRole("region", { name: "Tus tokens" }).getByRole("listitem")
}

async function createToken(page: Page, name: string, permission?: string) {
  await page.getByLabel("Nombre").fill(name)
  if (permission) await page.getByLabel("Permiso").selectOption(permission)
  await page.getByRole("button", { name: "Crear token" }).click()
  const secret = page.getByLabel(`Token «${name}»`)
  await expect(secret).toBeFocused()
  return secret.inputValue()
}

test("a token is created, shown once, copied and revoked", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await loginWithPassword(page)
  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Tokens de acceso" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Tokens de acceso" })).toBeVisible()
  await expect(page.getByText("No tienes ningún token")).toBeVisible()

  await page.getByRole("button", { name: "Crear token" }).click()
  await expect(page.getByLabel("Nombre")).toBeFocused()
  await expect(page.getByText("Escribe un nombre para reconocerlo después.")).toBeVisible()

  const secret = await createToken(page, "Claude")
  expect(secret).toMatch(/^keepel_pat_[\w-]{43}$/)
  await page.getByRole("button", { name: "Copiar token" }).click()
  await expect(page.getByText("Token copiado.")).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(secret)
  await page.getByRole("button", { name: "Ya lo he guardado" }).click()

  await createToken(page, "Taller", "Leer y escribir")
  await expect(tokens(page)).toHaveCount(2)
  await expect(tokens(page).filter({ hasText: "Claude" })).toContainText("Solo lee")
  await expect(tokens(page).filter({ hasText: "Taller" })).toContainText("Lee y escribe")

  await page.reload()
  await expect(tokens(page)).toHaveCount(2)
  expect(await page.content()).not.toContain("keepel_pat_")

  await page.getByRole("button", { name: "Revocar Claude" }).click()
  await page.getByRole("dialog", { name: "Revocar token" }).getByRole("button", { name: "Revocar token" }).click()
  await expect(tokens(page)).toHaveCount(1)
  await expect(tokens(page)).toContainText("Taller")
})

test("saving another password revokes the tokens", async ({ page, browser, request }) => {
  await loginWithPassword(page, "/account/tokens")
  await createToken(page, "Claude")
  await expect(tokens(page)).toHaveCount(1)

  const guest = await (await browser.newContext()).newPage()
  await guest.goto("/auth/forgot-password")
  await guest.getByLabel("Email").fill("driver@keepel.test")
  await guest.getByRole("button", { name: "Enviar enlace" }).click()
  await expect(guest.getByRole("heading", { level: 1, name: "Mira tu correo" })).toBeVisible()
  await guest.goto(`/auth/reset-password?token=${await readResetToken(request)}`)
  // The same password again: what matters is that somebody saved one.
  await guest.getByLabel("Contraseña nueva").fill("correct-horse")
  await guest.getByLabel("Repite la contraseña").fill("correct-horse")
  await guest.getByRole("button", { name: "Guardar contraseña" }).click()
  await expect(guest.getByRole("status")).toHaveText("Contraseña cambiada. Entra con la nueva.")

  await loginWithPassword(guest, "/account/tokens")
  await expect(guest.getByText("No tienes ningún token")).toBeVisible()
  await guest.context().close()
})

test("an account that is not named has neither the page nor its link", async ({ page }) => {
  await page.goto("/account/tokens")
  await expect(page).toHaveURL(/\/auth\/login\?redirect=%2Faccount%2Ftokens$/)

  await page.getByLabel("Email").fill("other@keepel.test")
  await page.getByLabel("Contraseña").fill("correct-horse")
  await page.getByRole("button", { name: "Entrar", exact: true }).click()
  await page.waitForURL("**/account/tokens")
  await expect(page.getByRole("heading", { name: "Tokens de acceso" })).toHaveCount(0)
  await expect((await openAccountMenu(page)).getByRole("menuitem", { name: "Tokens de acceso" })).toHaveCount(0)
})

test("the page fits a phone and asks to sign in again when the session has ended", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await loginWithPassword(page, "/account/tokens")
  await createToken(page, "Un nombre bastante largo para un agente en el móvil")
  await expect(tokens(page)).toHaveCount(1)
  // Negative where the page keeps the space of a scrollbar that it does not need.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  ).toBeLessThanOrEqual(0)
  await page.getByRole("button", { name: "Ya lo he guardado" }).click()
  await expect(page.getByLabel("Nombre")).toBeFocused()

  // Closes every session.
  await resetControlledServices(request)
  await page.getByLabel("Nombre").fill("Claude")
  await page.getByRole("button", { name: "Crear token" }).click()
  await expect(page).toHaveURL(/\/auth\/login\?redirect=%2Faccount%2Ftokens$/)
})
