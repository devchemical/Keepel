import { readFileSync } from "node:fs"
import { describe, expect, it } from "bun:test"
import { THEME_BAR_COLORS } from "@/lib/theme/theme"

const css = readFileSync(new URL("../../../styles/tokens.css", import.meta.url), "utf8")
const declarations = new Map([...css.matchAll(/^\s*(--[\w-]+):\s*(.+);$/gm)].map(([, name, value]) => [name, value]))

/** Resolves a role to the hex it has in one theme. */
function resolve(value: string, theme: "light" | "dark"): string {
  const pair = /^light-dark\((.+), (.+)\)$/.exec(value)
  if (pair) return resolve(pair[theme === "light" ? 1 : 2], theme)
  const reference = /^var\((--[\w-]+)\)$/.exec(value)
  if (reference) return resolve(declarations.get(reference[1]) ?? "", theme)
  if (!/^#[\da-f]{6}$/i.test(value)) throw new Error(`Cannot resolve ${value}`)
  return value
}

function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(first: string, second: string) {
  const levels = [luminance(first), luminance(second)]
  return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05)
}

const TEXT = 4.5
const MARK = 3
const PAIRS: [foreground: string, background: string, minimum: number][] = [
  ...["canvas", "surface", "surface-hover", "sunken"].flatMap((background): typeof PAIRS => [
    ["ink", background, TEXT],
    ["ink-2", background, TEXT],
    ["on-danger-soft", background, TEXT],
  ]),
  ["brand", "canvas", TEXT],
  ["brand", "surface", TEXT],
  ["brand", "brand-soft", MARK],
  ["on-brand", "brand", TEXT],
  ["on-brand", "brand-hover", TEXT],
  ["on-brand-soft", "brand-soft", TEXT],
  ["on-deep", "deep", TEXT],
  ["on-deep-2", "deep", TEXT],
  ["on-danger", "danger", TEXT],
  ["on-danger", "danger-hover", TEXT],
  ["on-danger-soft", "danger-soft", TEXT],
  ["on-warn-soft", "warn-soft", TEXT],
  ["on-toast", "toast", TEXT],
  ["control", "canvas", MARK],
  ["control", "surface", MARK],
  ["logo", "surface", MARK],
  ["on-plate", "plate", TEXT],
  ["ink", "brand-soft", TEXT],
  ["surface", "ink", TEXT],
]

describe.each(["light", "dark"] as const)("design tokens in the %s theme", (theme) => {
  const color = (role: string) => resolve(`var(--${role})`, theme)

  it.each(PAIRS)("--%s on --%s reaches %s:1", (foreground, background, minimum) => {
    expect(contrast(color(foreground), color(background))).toBeGreaterThanOrEqual(minimum)
  })

  it("keeps the floating bar readable over any content", () => {
    const glass = /^light-dark\((rgb\(.+?\)), (rgb\(.+?\))\)$/.exec(declarations.get("--glass") ?? "")
    const [red, green, blue, alpha] = glass?.[theme === "light" ? 1 : 2].match(/[\d.]+/g)?.map(Number) ?? []
    // The worst backdrop is a solid block of the text colour itself.
    const backdrop = color("ink")
    const mixed = [red, green, blue].map((channel, index) => {
      const behind = parseInt(backdrop.slice(1 + index * 2, 3 + index * 2), 16)
      return Math.round(channel * alpha + behind * (1 - alpha))
    })
    const hex = `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
    expect(contrast(color("ink"), hex)).toBeGreaterThanOrEqual(TEXT)
  })

  it("gives the browser bar the surface colour", () => {
    expect(THEME_BAR_COLORS[theme]).toBe<string>(color("surface"))
  })
})
