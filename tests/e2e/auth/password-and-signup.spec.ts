import { expect, test } from "@playwright/test"
import { resetControlledServices } from "../support/controlled-services-config"

test.beforeEach(async ({ request }) => {
  await resetControlledServices(request)
})

test("a user can sign in with a password and continue to a protected route", async ({ page }) => {
  await page.goto("/auth/login?redirect=%2Fvehicles")
  await page.getByLabel("Email").fill("driver@keepel.test")
  await page.getByLabel("Contraseña").fill("correct-horse")
  await page.getByRole("button", { name: "Entrar", exact: true }).click()

  await expect(page).toHaveURL(/\/vehicles$/)
  await expect(page.getByRole("button", { name: "Cuenta de Ada" })).toBeVisible()
  await expect(page.getByRole("heading", { level: 1, name: "Vehículos" })).toBeVisible()
})

test("invalid password credentials show stable user-facing feedback", async ({ page }) => {
  await page.goto("/auth/login")
  await page.getByLabel("Email").fill("driver@keepel.test")
  await page.getByLabel("Contraseña").fill("incorrect-password")
  await page.getByRole("button", { name: "Entrar", exact: true }).click()

  await expect(page.getByText("El email o la contraseña no son correctos.", { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/login$/)
})

test("a rate-limit outage blocks password login with an incident reference", async ({ page, request }) => {
  await resetControlledServices(request, { rateLimitMode: "error" })
  await page.goto("/auth/login")
  await page.getByLabel("Email").fill("driver@keepel.test")
  await page.getByLabel("Contraseña").fill("correct-horse")
  await page.getByRole("button", { name: "Entrar", exact: true }).click()

  const alert = page.getByRole("alert").filter({ hasText: "El servicio de acceso no está disponible" })
  await expect(alert).toContainText(
    "El servicio de acceso no está disponible en este momento. Inténtalo de nuevo en unos minutos."
  )
  await expect(alert).toContainText(/Referencia: [0-9a-f-]{36}/)
  await expect(page).toHaveURL(/\/auth\/login$/)
})

test("signup requiring email confirmation leads to the confirmation instructions", async ({ page }) => {
  await page.goto("/auth/signup")
  await page.getByLabel("Nombre completo").fill("Grace Mechanic")
  await page.getByLabel("Email").fill("grace@keepel.test")
  await page.getByLabel("Contraseña", { exact: true }).fill("correct-horse")
  await page.getByLabel("Repite la contraseña").fill("correct-horse")
  await page.getByRole("button", { name: "Crear cuenta", exact: true }).click()

  await expect(page).toHaveURL(/\/auth\/signup-success$/)
  await expect(page.getByRole("heading", { level: 1, name: "Confirma tu email" })).toBeVisible()
})

test("a rate-limit outage blocks signup with an incident reference", async ({ page, request }) => {
  await resetControlledServices(request, { rateLimitMode: "error" })
  await page.goto("/auth/signup")
  await page.getByLabel("Nombre completo").fill("Grace Mechanic")
  await page.getByLabel("Email").fill("grace@keepel.test")
  await page.getByLabel("Contraseña", { exact: true }).fill("correct-horse")
  await page.getByLabel("Repite la contraseña").fill("correct-horse")
  await page.getByRole("button", { name: "Crear cuenta", exact: true }).click()

  const alert = page.getByRole("alert").filter({ hasText: "El servicio de acceso no está disponible" })
  await expect(alert).toContainText(
    "El servicio de acceso no está disponible en este momento. Inténtalo de nuevo en unos minutos."
  )
  await expect(alert).toContainText(/Referencia: [0-9a-f-]{36}/)
  await expect(page).toHaveURL(/\/auth\/signup$/)
})
