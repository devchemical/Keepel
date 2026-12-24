import { parseTheme, serializeThemeCookie, themeAttribute, themeBarColor, type Theme } from "@/lib/theme/theme"

/** Browser side of the preference. The root element is the only state, so every control reads the same value. */
export function readDocumentTheme(): Theme {
  return parseTheme(document.documentElement.dataset.theme)
}

export function subscribeToDocumentTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] })
  return () => observer.disconnect()
}

export function applyDocumentTheme(theme: Theme) {
  document.cookie = serializeThemeCookie(theme, window.location.protocol === "https:")

  const attribute = themeAttribute(theme)
  if (attribute) document.documentElement.dataset.theme = attribute
  else delete document.documentElement.dataset.theme

  for (const scheme of ["light", "dark"] as const) {
    document
      .querySelector(`meta[name="theme-color"][media*="${scheme}"]`)
      ?.setAttribute("content", themeBarColor(theme, scheme))
  }
}
