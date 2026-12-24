import { expect, test, type Locator, type Page } from "@playwright/test"
import { loginWithPassword } from "./support/auth"
import { readStoredData, resetControlledServices } from "./support/controlled-services-config"
import { rejected, routeDataOperation } from "./support/data-api-routes"

const vehicleId = "00000000-0000-4000-8000-000000000093"
const history = `/vehicles/${vehicleId}/maintenance`

/** WCAG contrast of an element's text or border against everything painted behind it. */
function contrast(locator: Locator, property: "color" | "borderTopColor" = "color") {
  return locator.evaluate((element, painted) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
    if (!context) throw new Error("Canvas is not available")
    const luminance = () => {
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((channel) => {
        const value = channel / 255
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const paint = (color: string) => {
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
    }
    const layers: string[] = []
    // A border is judged against its surroundings, text against its own background.
    let node = painted === "color" ? element : element.parentElement
    for (; node; node = node.parentElement) layers.unshift(getComputedStyle(node).backgroundColor)
    paint("white")
    layers.forEach(paint)
    const behind = luminance()
    paint(getComputedStyle(element)[painted])
    const front = luminance()
    return (Math.max(behind, front) + 0.05) / (Math.min(behind, front) + 0.05)
  }, property)
}

/** A dialog closed while the menu that opened it is still animating out leaves the page unclickable (Radix). */
const menuGone = (page: Page) => expect(page.locator('[role="menu"]')).toHaveCount(0)
const overflow = (locator: Locator) => locator.evaluate((element) => element.scrollWidth - element.clientWidth)
const focusInside = (locator: Locator) => locator.evaluate((element) => element.contains(document.activeElement))

test.describe("dialogs", () => {
  test("inline errors and irreversible-action warnings are readable", async ({ page, request }) => {
    await resetControlledServices(request, { maintenance: true })
    await loginWithPassword(page, "/vehicles")
    await page.getByRole("button", { name: "Acciones de Synthetic Maintenance" }).click()
    await page.getByRole("menuitem", { name: "Eliminar", exact: true }).click()
    const dialog = page.getByRole("dialog", { name: "Eliminar Vehículo" })
    expect(await contrast(dialog.getByText("Esta acción no se puede deshacer"))).toBeGreaterThanOrEqual(4.5)
    await routeDataOperation(page, "mutate_data", (route) => route.fulfill(rejected()))
    await dialog.getByRole("button", { name: "Eliminar Vehículo" }).click()
    expect(await contrast(dialog.getByRole("alert"))).toBeGreaterThanOrEqual(4.5)
  })

  test("closing a dialog opened from a menu with the pointer returns focus to the menu button", async ({
    page,
    request,
  }) => {
    await resetControlledServices(request, { maintenance: true })
    await loginWithPassword(page, "/vehicles")
    const trigger = page.getByRole("button", { name: "Acciones de Synthetic Maintenance" })
    await trigger.click()
    await page.getByRole("menuitem", { name: "Eliminar", exact: true }).click()
    const dialog = page.getByRole("dialog", { name: "Eliminar Vehículo" })
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  for (const [name, viewport] of [
    ["desktop", { width: 1280, height: 800 }],
    ["mobile", { width: 390, height: 844 }],
  ] as const) {
    test(`focus moves into a dialog and returns to its trigger on ${name}`, async ({ page, request }) => {
      await page.setViewportSize(viewport)
      await resetControlledServices(request, { maintenance: true })
      await loginWithPassword(page, "/vehicles")
      const trigger = page.getByRole("button", { name: "Acciones de Synthetic Maintenance" })
      await trigger.focus()
      await page.keyboard.press("Enter")
      await page.getByRole("menuitem", { name: "Editar", exact: true }).press("Enter")
      const dialog = page.getByRole("dialog", { name: "Editar Vehículo" })
      await expect(dialog).toBeVisible()
      await expect.poll(() => focusInside(dialog)).toBe(true)
      await menuGone(page)
      await page.keyboard.press("Escape")
      await expect(dialog).toBeHidden()
      await expect(trigger).toBeFocused()
    })
  }

  test("every control of the service rows has its own name", async ({ page, request }) => {
    await resetControlledServices(request, { maintenance: true })
    await loginWithPassword(page, history)
    await page.getByRole("button", { name: "Agregar Primer Mantenimiento" }).click()
    const dialog = page.getByRole("dialog", { name: "Agregar Mantenimiento" })
    await dialog.getByRole("button", { name: "Agregar", exact: true }).click()
    await dialog.getByLabel("Descripción").nth(1).fill("Segundo")
    await dialog.getByLabel("Costo (€)").nth(1).fill("12")
    await dialog.getByRole("button", { name: "Quitar servicio 1", exact: true }).click()
    await expect(dialog.getByLabel("Descripción")).toHaveValue("Segundo")
    await expect(dialog.getByLabel("Costo (€)")).toHaveValue("12")
  })
})

test("field and secondary button borders reach 3:1", async ({ page }) => {
  await page.goto("/auth/login")
  expect(await contrast(page.getByLabel("Email"), "borderTopColor")).toBeGreaterThanOrEqual(3)
  expect(await contrast(page.getByRole("link", { name: /Google/ }), "borderTopColor")).toBeGreaterThanOrEqual(3)
})

test.describe("at 320 px", () => {
  test.use({ viewport: { width: 320, height: 700 } })

  test("the record editor fits and a long vehicle name is shown whole", async ({ page, request }) => {
    await resetControlledServices(request, {
      maintenance: true,
      records: [
        {
          id: "00000000-0000-4000-8000-000000000301",
          type: "oil_change",
          service_date: "2026-01-02",
          created_at: "2026-01-02T00:00:00Z",
        },
      ],
    })
    await loginWithPassword(page, history)
    // The consent banner covers most of a 320 px screen until it is answered.
    await page.getByRole("button", { name: "Rechazar analítica" }).click()
    await page.getByRole("button", { name: "Acciones del mantenimiento Cambio de Aceite" }).click()
    await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
    const dialog = page.getByRole("dialog", { name: "Editar Registro de Mantenimiento" })
    await expect(dialog).toBeVisible()
    expect(await overflow(dialog)).toBe(0)
    await menuGone(page)
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()

    for (const [item, name] of [
      ["Registrar Mantenimiento", "Agregar Mantenimiento"],
      ["Programar Servicio", "Programar Servicio"],
    ]) {
      await page.getByRole("button", { name: "Agregar", exact: true }).click()
      await page.getByRole("menuitem", { name: item, exact: true }).click()
      const create = page.getByRole("dialog", { name, exact: true })
      await expect(create).toBeVisible()
      expect(await overflow(create)).toBe(0)
      await menuGone(page)
      await page.keyboard.press("Escape")
      await expect(create).toBeHidden()
    }

    await page.goto("/vehicles")
    await page.getByRole("button", { name: "Acciones de Synthetic Maintenance" }).click()
    await page.getByRole("menuitem", { name: "Editar", exact: true }).click()
    const vehicle = page.getByRole("dialog", { name: "Editar Vehículo" })
    await expect(vehicle).toBeVisible()
    expect(await overflow(vehicle)).toBe(0)
    await vehicle.getByLabel("Modelo").fill("Clase V 250 d Extralarga Avantgarde")
    await vehicle.getByRole("button", { name: "Actualizar Vehículo" }).click()
    await expect(vehicle).toBeHidden()
    await page.goto(history)
    const title = page.getByText("Synthetic Clase V 250 d Extralarga Avantgarde", { exact: true })
    await expect(title).toBeVisible()
    expect(await title.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  })
})

test("cancelling a forecast asks first and keeps focus on the list", async ({ page, request }) => {
  await resetControlledServices(request, { maintenance: true, maintenanceSchedule: true })
  await loginWithPassword(page)
  const forecast = page.getByRole("listitem", { name: "Cambio de Aceite", exact: true })
  const actions = page.getByRole("button", { name: "Acciones de Cambio de Aceite", exact: true })
  const confirmation = page.getByRole("dialog", { name: "Cancelar previsión" })

  await actions.click()
  await page.getByRole("menuitem", { name: "Cancelar previsión", exact: true }).click()
  await expect(confirmation).toContainText("Cambio de Aceite")
  await confirmation.getByRole("button", { name: "Volver", exact: true }).click()
  await expect(confirmation).toBeHidden()
  await expect(actions).toBeFocused()
  expect((await readStoredData(request)).forecast.status).toBe("pending")

  await actions.click()
  await page.getByRole("menuitem", { name: "Cancelar previsión", exact: true }).click()
  await confirmation.getByRole("button", { name: "Cancelar previsión", exact: true }).click()
  await expect(forecast).toHaveCount(0)
  await expect(page.getByText("Próximos Mantenimientos", { exact: true })).toBeFocused()
  expect((await readStoredData(request)).forecast.status).toBe("cancelled")
})

test.describe("access forms", () => {
  test("the password can be revealed with the keyboard", async ({ page }) => {
    await page.goto("/auth/login")
    const password = page.getByLabel("Contraseña")
    await password.fill("correct-horse")
    await password.press("Tab")
    const toggle = page.getByRole("button", { name: "Mostrar contraseña" })
    expect((await toggle.boundingBox())?.height).toBe(44)
    await expect(toggle).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(password).toHaveAttribute("type", "text")
    await expect(page.getByRole("button", { name: "Ocultar contraseña" })).toBeFocused()
  })

  test("a failed login keeps the email and asks for the password again", async ({ page, request }) => {
    await resetControlledServices(request)
    await page.goto("/auth/login")
    await page.getByLabel("Email").fill("driver@keepel.test")
    await page.getByLabel("Contraseña").fill("incorrect-password")
    await page.getByRole("button", { name: "Iniciar Sesión", exact: true }).click()
    const alert = page.getByText("El email o la contraseña no son correctos.")
    await expect(alert).toBeVisible()
    expect(await contrast(alert)).toBeGreaterThanOrEqual(4.5)
    await expect(page.getByLabel("Email")).toHaveValue("driver@keepel.test")
    await expect(page.getByLabel("Contraseña")).toHaveValue("")
    await expect(page.getByLabel("Contraseña")).toHaveAttribute("aria-invalid", "true")
    await expect(page.getByLabel("Contraseña")).toBeFocused()
  })

  test("an invalid signup keeps the identity fields and explains the field to fix", async ({ page }) => {
    await page.goto("/auth/signup")
    await page.getByLabel("Nombre Completo").fill("Ada Driver")
    await page.getByLabel("Email").fill("ada@keepel.test")
    await page.getByLabel("Contraseña", { exact: true }).fill("correct-horse")
    await page.getByLabel("Confirmar Contraseña").fill("another-horse")
    await page.getByRole("button", { name: "Crear Cuenta", exact: true }).click()
    const confirm = page.getByLabel("Confirmar Contraseña")
    await expect(confirm).toHaveAccessibleDescription("Las contraseñas no coinciden.")
    await expect(confirm).toHaveAttribute("aria-invalid", "true")
    await expect(page.getByLabel("Nombre Completo")).toHaveValue("Ada Driver")
    await expect(page.getByLabel("Email")).toHaveValue("ada@keepel.test")
    await expect(page.getByLabel("Email")).not.toHaveAttribute("aria-invalid", "true")
  })
})

test("the landing page only promises what the application does", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.locator("main, body").first()).not.toContainText(
    /10[.,]000|miles de usuarios|fotografías|notificaciones automáticas|patrones/i
  )
})
