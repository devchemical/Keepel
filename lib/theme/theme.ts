/**
 * Theme preference. A device setting, not account data: it lives in a cookie so the server renders the chosen
 * theme on the first byte, without a flash or an inline script. Following the system stores nothing.
 */
export const THEMES = ["system", "light", "dark"] as const
export type Theme = (typeof THEMES)[number]

export const THEME_COOKIE_NAME = "keepel_theme"
const THEME_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

/** `--bg-surface` in each theme (styles/tokens.css): the colour next to the browser's own bar. */
export const THEME_BAR_COLORS = { light: "#ffffff", dark: "#1e293b" } as const
type SystemScheme = keyof typeof THEME_BAR_COLORS

export function parseTheme(value: string | undefined): Theme {
  return THEMES.find((theme) => theme === value) ?? "system"
}

/** Value of `data-theme` on the root element; absent while the system decides. */
export function themeAttribute(theme: Theme): SystemScheme | undefined {
  return theme === "system" ? undefined : theme
}

/** Browser bar colour when the system prefers `scheme`; a chosen theme wins over the system. */
export function themeBarColor(theme: Theme, scheme: SystemScheme): string {
  return THEME_BAR_COLORS[themeAttribute(theme) ?? scheme]
}

export function serializeThemeCookie(theme: Theme, secure: boolean): string {
  const [value, maxAge] = theme === "system" ? ["", 0] : [theme, THEME_MAX_AGE_SECONDS]
  return `${THEME_COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? "; Secure" : ""}`
}
