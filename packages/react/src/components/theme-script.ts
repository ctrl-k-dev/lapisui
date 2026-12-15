// No "use client": this module is server-safe. Next server components can
// import the script string and render <ThemeScript /> in the root layout.
// No JSX either, so build tools can load it with plain type stripping (e.g. a
// Vite config importing `themeScript`).
import { createElement } from "react"

/** The user's choice. "system" follows `prefers-color-scheme`. */
export type Theme = "light" | "dark" | "system"

/** The theme applied to the page: never "system". */
export type ResolvedTheme = "light" | "dark"

/**
 * Options shared by `ThemeProvider`, `getThemeScript` and `<ThemeScript>`.
 * Pass the same object to both so the script and the provider read the same
 * key.
 */
export type ThemeOptions = {
  /** localStorage key that holds the choice. Default "lapis-theme". */
  storageKey?: string
  /** Used when nothing valid is stored. Default "system". */
  defaultTheme?: Theme
}

export const DEFAULT_THEME_STORAGE_KEY = "lapis-theme"
export const DEFAULT_THEME: Theme = "system"
export const THEMES: readonly Theme[] = ["light", "dark", "system"]
export const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)"

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system"
}

/**
 * The pre-paint script body, as a string literal. It is the single source of
 * the startup logic: `ThemeProvider` follows the same steps (see
 * theme-provider.tsx; theme-script.test.tsx checks the two agree).
 *
 * It is a literal, not `fn.toString()`, on purpose: minifiers and coverage
 * tools rewrite function bodies, so `toString()` would change between dev and
 * prod builds and between an app's server and client bundles. That breaks CSP
 * hashes and the hydration of `<ThemeScript>`. Minifiers leave string
 * contents alone.
 *
 * Steps: read the stored choice (storage access may throw), fall back to the
 * default when it is missing or invalid, resolve "system" with matchMedia,
 * then set exactly one of the `light`/`dark` classes on <html>. Color scheme
 * (scrollbars, form controls) follows from the `color-scheme` rules in
 * globals.css, so the script adds no inline style.
 */
const SCRIPT_BODY =
  'function(k,d){try{var t=null;try{t=localStorage.getItem(k)}catch(e){}' +
  'if(t!=="light"&&t!=="dark"&&t!=="system")t=d;' +
  'if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";' +
  'var c=document.documentElement.classList;c.remove(t==="dark"?"light":"dark");c.add(t)}catch(e){}}'

/** JSON with `<` escaped, so a value can't close the surrounding <script>. */
function literal(value: string) {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}

/**
 * The inline script that applies the stored theme before first paint. Put it
 * in <head>, before any body content. The result depends only on the options,
 * so a CSP can allow it by its sha256 hash.
 */
export function getThemeScript({
  storageKey = DEFAULT_THEME_STORAGE_KEY,
  defaultTheme = DEFAULT_THEME,
}: ThemeOptions = {}): string {
  if (!isTheme(defaultTheme)) {
    throw new Error(`getThemeScript: invalid defaultTheme ${String(defaultTheme)}`)
  }
  return `(${SCRIPT_BODY})(${literal(storageKey)},${literal(defaultTheme)})`
}

/** `getThemeScript()` with the defaults: key "lapis-theme", default "system". */
export const themeScript: string = getThemeScript()

/**
 * Renders the pre-paint script as an inline <script>. Render it in <head>;
 * it doesn't need to be first, only before body content. Works in server components and hydrates without a mismatch, because
 * the content depends only on the props.
 */
export function ThemeScript(props: ThemeOptions) {
  return createElement("script", { dangerouslySetInnerHTML: { __html: getThemeScript(props) } })
}
