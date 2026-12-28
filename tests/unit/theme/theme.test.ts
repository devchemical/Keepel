import { describe, expect, it } from "bun:test"
import { parseTheme, serializeThemeCookie, themeAttribute, themeBarColor } from "@/lib/theme/theme"

describe("theme preference", () => {
  it.each([
    [undefined, "system"],
    ["", "system"],
    ["sepia", "system"],
    ["system", "system"],
    ["light", "light"],
    ["dark", "dark"],
  ])("reads the cookie value %j as %s", (value, theme) => {
    expect(parseTheme(value)).toBe<string>(theme)
  })

  it("marks the document only when a theme was chosen", () => {
    expect(themeAttribute("system")).toBeUndefined()
    expect(themeAttribute("dark")).toBe("dark")
  })

  it("gives the browser bar the chosen theme, or the system one", () => {
    expect(themeBarColor("system", "dark")).toBe("#1e293b")
    expect(themeBarColor("light", "dark")).toBe("#ffffff")
    expect(themeBarColor("dark", "light")).toBe("#1e293b")
  })

  it("keeps a chosen theme for a year and deletes the cookie when following the system", () => {
    expect(serializeThemeCookie("dark", true)).toBe("keepel_theme=dark; Path=/; Max-Age=31536000; SameSite=Lax; Secure")
    expect(serializeThemeCookie("system", false)).toBe("keepel_theme=; Path=/; Max-Age=0; SameSite=Lax")
  })
})
