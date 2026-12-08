import { expect, test, type Page } from "@playwright/test"
import { resetControlledServices } from "../support/controlled-services-config"

/**
 * Stands in for Google's consent screen: Keepel's /auth/google answer (with its OAuth state cookie)
 * is redirected straight back to Keepel's callback. The real Google is never contacted.
 */
async function answerAsGoogle(page: Page, result: (authorization: URL) => Record<string, string>) {
  const authorizations: URL[] = []
  await page.route("https://accounts.google.com/**", (route) => route.abort())
  await page.route("**/auth/google?**", async (route) => {
    const response = await route.fetch({ maxRedirects: 0 })
    const authorization = new URL(response.headers().location ?? "")
    authorizations.push(authorization)
    const callback = new URL(authorization.searchParams.get("redirect_uri") ?? "")
    for (const [name, value] of Object.entries(result(authorization))) callback.searchParams.set(name, value)
    await route.fulfill({ status: 302, headers: { ...response.headers(), location: callback.toString() } })
  })
  return authorizations
}

test("Google OAuth starts on the server with PKCE state and Keepel's own callback", async ({ page, request }) => {
  await resetControlledServices(request)
  const authorizations = await answerAsGoogle(page, (authorization) => ({
    error: "access_denied",
    state: authorization.searchParams.get("state") ?? "",
  }))
  await page.goto("/auth/login?redirect=%2Fvehicles")

  await page.getByRole("link", { name: "Continuar con Google" }).click()

  await expect(page).toHaveURL(/\/auth\/error/)
  const [authorization] = authorizations
  expect(authorization?.origin).toBe("https://accounts.google.com")
  expect(authorization?.searchParams.get("client_id")).toBe("e2e-google-client")
  expect(authorization?.searchParams.get("redirect_uri")).toBe("http://localhost:3100/api/auth/callback/google")
  expect(authorization?.searchParams.get("code_challenge_method")).toBe("S256")
  expect(authorization?.searchParams.get("scope")).toContain("email")
  expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain("keepel.session_token")
})

test("Google OAuth cancellation maps to a stable public error", async ({ page, request }) => {
  await resetControlledServices(request)
  await answerAsGoogle(page, (authorization) => ({
    error: "access_denied",
    error_description: "controlled provider description",
    state: authorization.searchParams.get("state") ?? "",
  }))
  await page.goto("/auth/login")

  await page.getByRole("link", { name: "Continuar con Google" }).click()

  await expect(page).toHaveURL(/\/auth\/error\?error=oauth_cancelled$/)
  await expect(
    page.getByText("Cancelaste el inicio de sesión con Google. Puedes intentarlo de nuevo cuando quieras.", {
      exact: true,
    })
  ).toBeVisible()
  await expect(page.getByText(/oauth_cancelled/)).toHaveCount(0)
  await expect(page.getByText(/controlled provider description/i)).toHaveCount(0)
})

test("a forged Google callback is refused without revealing provider details", async ({ page, request }) => {
  await resetControlledServices(request)
  await answerAsGoogle(page, () => ({ code: "controlled-provider-secret", state: "forged-state" }))
  await page.goto("/auth/login")

  await page.getByRole("link", { name: "Continuar con Google" }).click()

  await expect(page).toHaveURL(/\/auth\/error\?error=/)
  await expect(
    page.getByText("Ocurrió un error no especificado durante la autenticación.", { exact: true })
  ).toBeVisible()
  expect(page.url()).not.toContain("controlled-provider-secret")
  await expect(page.getByText(/controlled-provider-secret/i)).toHaveCount(0)
  expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain("keepel.session_token")
})

test("Unknown OAuth error values show the generic message without echoing the value", async ({ page }) => {
  await page.goto("/auth/error?error=%3Cb%3Einjected-value%3C%2Fb%3E")

  await expect(
    page.getByText("Ocurrió un error no especificado durante la autenticación.", { exact: true })
  ).toBeVisible()
  await expect(page.getByText(/injected-value/)).toHaveCount(0)
})

test("Google sign-in button clears its spinner when the page is shown again", async ({ page, request }) => {
  await resetControlledServices(request)
  await page.goto("/auth/login")
  // Cancel the link's default navigation after React handles the click, so the loading state can be observed.
  await page.evaluate(() => window.addEventListener("click", (event) => event.preventDefault()))

  const googleLink = page.getByRole("link", { name: "Continuar con Google" })
  await googleLink.click()
  await expect(googleLink).toHaveAttribute("aria-busy", "true")

  // A back/forward cache restore fires `pageshow` with `persisted: true` on the kept document.
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })))

  await expect(googleLink).toHaveAttribute("aria-busy", "false")
})
