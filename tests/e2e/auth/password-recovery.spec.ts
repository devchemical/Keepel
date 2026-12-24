import { expect, test, type Page } from "@playwright/test"
import { loginWithPassword } from "../support/auth"
import { readResetToken, resetControlledServices } from "../support/controlled-services-config"

const NEW_PASSWORD = "battery-staple"

test.beforeEach(async ({ request }) => {
  await resetControlledServices(request)
})

async function askForLink(page: Page, email: string) {
  await page.goto("/auth/login")
  await page.getByRole("link", { name: "He olvidado la contraseña" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Recuperar la contraseña" })).toBeVisible()
  await page.getByLabel("Email").fill(email)
  await page.getByRole("button", { name: "Enviar enlace" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Mira tu correo" })).toBeVisible()
}

async function choosePassword(page: Page, password: string, repeated = password) {
  await page.getByLabel("Contraseña nueva").fill(password)
  await page.getByLabel("Repite la contraseña").fill(repeated)
  await page.getByRole("button", { name: "Guardar contraseña" }).click()
}

async function login(page: Page, password: string) {
  await page.getByLabel("Email").fill("driver@keepel.test")
  await page.getByLabel("Contraseña").fill(password)
  await page.getByRole("button", { name: "Entrar", exact: true }).click()
}

test("a forgotten password is replaced through the link, once, and every session is closed", async ({
  page,
  browser,
  request,
}) => {
  const elsewhere = await (await browser.newContext()).newPage()
  await loginWithPassword(elsewhere, "/vehicles")

  await askForLink(page, "driver@keepel.test")
  const link = `/auth/reset-password?token=${await readResetToken(request)}`
  // The link also works where the account is signed in.
  await elsewhere.goto(link)
  await choosePassword(elsewhere, NEW_PASSWORD, "another-one")
  await expect(elsewhere.getByText("Las contraseñas no coinciden.", { exact: true })).toBeVisible()
  await expect(elsewhere.getByLabel("Repite la contraseña")).toBeFocused()
  await choosePassword(elsewhere, NEW_PASSWORD)

  await expect(elsewhere.getByRole("status")).toHaveText("Contraseña cambiada. Entra con la nueva.")
  await expect(elsewhere.getByRole("button", { name: "Cuenta de Ada" })).toHaveCount(0)
  await login(elsewhere, "correct-horse")
  await expect(elsewhere.getByText("El email o la contraseña no son correctos.", { exact: true })).toBeVisible()
  await login(elsewhere, NEW_PASSWORD)
  await expect(elsewhere.getByRole("button", { name: "Cuenta de Ada" })).toBeVisible()

  await page.goto(link)
  await choosePassword(page, "a-third-password")
  await expect(page.getByRole("heading", { level: 1, name: "El enlace ya no sirve" })).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/reset-password$/)
  await page.getByRole("link", { name: "Pedir otro enlace" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Recuperar la contraseña" })).toBeVisible()
  await elsewhere.context().close()
})

test("asking for a link never says whether the account exists", async ({ page, request }) => {
  await askForLink(page, "nobody@keepel.test")
  expect(await readResetToken(request)).toBeNull()
})

test("an email to fix and an outage are explained without losing it", async ({ page, request }) => {
  await page.goto("/auth/forgot-password")
  await page.getByLabel("Email").fill("driver@local")
  await page.getByRole("button", { name: "Enviar enlace" }).click()
  await expect(page.getByText("Escribe un email completo, como nombre@correo.com.", { exact: true })).toBeVisible()
  await expect(page.getByLabel("Email")).toBeFocused()

  await resetControlledServices(request, { rateLimitMode: "error" })
  await page.getByLabel("Email").fill("driver@keepel.test")
  await page.getByRole("button", { name: "Enviar enlace" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "no está disponible" })).toContainText(
    /Referencia: [0-9a-f-]{36}/
  )
  await expect(page.getByLabel("Email")).toHaveValue("driver@keepel.test")
})
