"use client"

import * as React from "react"

import {
  COLOR_SCHEME_QUERY,
  DEFAULT_THEME,
  DEFAULT_THEME_STORAGE_KEY,
  isTheme,
  type ResolvedTheme,
  type Theme,
  type ThemeOptions,
} from "@ctrl-k/lapis-react/components/theme-script"

export type { ResolvedTheme, Theme, ThemeOptions }

export type ThemeContextValue = {
  /**
   * The user's choice. During server rendering and hydration this is
   * `defaultTheme`, because the server can't read localStorage. The stored
   * choice arrives in the render right after hydration.
   */
  theme: Theme
  /**
   * The theme applied to <html>: `forcedTheme`, else `theme` with "system"
   * resolved. Same caveat as `theme`: during server rendering and hydration
   * "system" resolves to "light".
   */
  resolvedTheme: ResolvedTheme
  /** The `forcedTheme` prop, or null. */
  forcedTheme: ResolvedTheme | null
  /** Stores the choice and applies it. Works in memory when storage is blocked. */
  setTheme: (theme: Theme) => void
}

export type ThemeProviderProps = ThemeOptions & {
  children?: React.ReactNode
  /** Overrides the choice while set. Never stored. */
  forcedTheme?: ResolvedTheme | null
  /** Turns off CSS transitions for one frame while the theme changes. */
  disableTransitionOnChange?: boolean
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null)

/* Storage. Every access is wrapped: Safari private mode and Firefox with
 * cookies blocked throw on `localStorage` itself or on setItem. */

/** The stored value, or undefined when storage can't be read at all. */
function readStorage(key: string): string | null | undefined {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return undefined
  }
}

/** False when the write failed (blocked or full). */
function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function isLocalStorage(area: Storage | null) {
  try {
    return area === window.localStorage
  } catch {
    return false
  }
}

/** Same steps as the pre-paint script: stored value if valid, else the default. */
function readTheme(key: string, defaultTheme: Theme): Theme {
  const stored = readStorage(key)
  return isTheme(stored) ? stored : defaultTheme
}

/** null where matchMedia doesn't exist (jsdom, some test setups). */
function colorSchemeQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(COLOR_SCHEME_QUERY) : null
}

function systemPrefersDark() {
  return colorSchemeQuery()?.matches ?? false
}

/** Sets exactly one of the `light`/`dark` classes on <html>, like the script. */
function applyTheme(resolved: ResolvedTheme) {
  const classes = document.documentElement.classList
  classes.remove(resolved === "dark" ? "light" : "dark")
  classes.add(resolved)
}

function disableTransitions() {
  const style = document.createElement("style")
  style.appendChild(
    document.createTextNode("*,*::before,*::after{transition:none!important}")
  )
  document.head.appendChild(style)
  return () => {
    // Force a style recalc with transitions off, then restore them.
    window.getComputedStyle(document.body)
    requestAnimationFrame(() => requestAnimationFrame(() => style.remove()))
  }
}

/** The choice, kept in memory and mirrored to localStorage. */
function createThemeStore(key: string, defaultTheme: Theme) {
  let current: Theme | null = null
  // Set once a write fails: storage no longer reflects the choice, so never
  // read it back over the in-memory value.
  let memoryOnly = false
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach((listener) => listener())
  const update = (next: Theme) => {
    if (next === current) return
    current = next
    emit()
  }
  /** Re-reads storage: it may have changed while nobody listened. */
  const resync = () => {
    if (memoryOnly) return
    const stored = readStorage(key)
    if (stored === undefined) return
    update(isTheme(stored) ? stored : defaultTheme)
  }
  const onStorage = (event: StorageEvent) => {
    if (!isLocalStorage(event.storageArea)) return
    // key null: another tab called localStorage.clear().
    if (event.key !== null && event.key !== key) return
    update(isTheme(event.newValue) ? event.newValue : defaultTheme)
  }
  // A page restored from the back/forward cache missed storage events.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) resync()
  }

  return {
    get(): Theme {
      current ??= readTheme(key, defaultTheme)
      return current
    },
    set(theme: Theme) {
      if (!writeStorage(key, theme)) memoryOnly = true
      update(theme)
    },
    subscribe(listener: () => void) {
      const first = listeners.size === 0
      listeners.add(listener)
      if (first) {
        window.addEventListener("storage", onStorage)
        window.addEventListener("pageshow", onPageShow)
        if (current !== null) resync()
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          window.removeEventListener("storage", onStorage)
          window.removeEventListener("pageshow", onPageShow)
        }
      }
    },
  }
}

function subscribeSystem(listener: () => void) {
  const media = colorSchemeQuery()
  if (!media) return () => {}
  // Safari < 14 has only the deprecated addListener/removeListener.
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", listener)
    return () => media.removeEventListener("change", listener)
  }
  media.addListener(listener)
  return () => media.removeListener(listener)
}

const noopSubscribe = () => () => {}

/**
 * False while the server renders and while React hydrates, true after. In a
 * client-only render (`createRoot`) it is true from the first render.
 */
export function useHydrated(): boolean {
  return React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )
}

/**
 * Tracks the light/dark/system choice, applies it to <html> and follows the
 * system setting live while the choice is "system". Pair it with
 * `<ThemeScript>` (or `themeScript`) in <head> so the first paint is already
 * in the right theme. Renders no DOM and never touches window, document or
 * storage during server rendering.
 */
export function ThemeProvider({
  children,
  storageKey = DEFAULT_THEME_STORAGE_KEY,
  defaultTheme = DEFAULT_THEME,
  forcedTheme = null,
  disableTransitionOnChange = false,
}: ThemeProviderProps) {
  const store = React.useMemo(
    () => createThemeStore(storageKey, defaultTheme),
    [storageKey, defaultTheme]
  )
  // Server snapshots: the server can't know the choice or the system
  // setting. Hydration renders with these, then React re-renders with the
  // client values, so nothing mismatches.
  const theme = React.useSyncExternalStore(
    store.subscribe,
    store.get,
    () => defaultTheme
  )
  const systemDark = React.useSyncExternalStore(
    subscribeSystem,
    systemPrefersDark,
    () => false
  )
  const hydrated = useHydrated()

  const resolvedTheme: ResolvedTheme =
    forcedTheme ?? (theme === "system" ? (systemDark ? "dark" : "light") : theme)

  const applied = React.useRef<ResolvedTheme | null>(null)
  React.useLayoutEffect(() => {
    // Skip the hydration pass: it renders server snapshots, and applying them
    // would undo what the pre-paint script set.
    if (!hydrated) return
    const isChange = applied.current !== null && applied.current !== resolvedTheme
    applied.current = resolvedTheme
    const restore = isChange && disableTransitionOnChange ? disableTransitions() : null
    applyTheme(resolvedTheme)
    restore?.()
  }, [hydrated, resolvedTheme, disableTransitionOnChange])

  const setTheme = React.useCallback(
    (next: Theme) => {
      if (isTheme(next)) store.set(next)
    },
    [store]
  )

  const value = React.useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, forcedTheme, setTheme }),
    [theme, resolvedTheme, forcedTheme, setTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/** The theme class the pre-paint script put on <html>, if any. */
function scriptTheme(): ResolvedTheme | null {
  const classes = document.documentElement.classList
  if (classes.contains("dark")) return "dark"
  if (classes.contains("light")) return "light"
  return null
}

export type ThemeHtmlProps = React.ComponentProps<"html">

/**
 * The class list the pre-paint script leaves behind: `classList` splits on
 * whitespace, drops empties and duplicates and keeps first-seen order. The
 * theme class is managed here, so `light`/`dark` in `className` are dropped.
 * Exported for tests.
 */
export function themeHtmlClassName(
  className: string | undefined,
  theme: ResolvedTheme | null
): string | undefined {
  const classes = new Set<string>()
  for (const name of (className ?? "").split(/\s+/)) {
    if (name && name !== "light" && name !== "dark") classes.add(name)
  }
  if (theme) classes.add(theme)
  return classes.size ? [...classes].join(" ") : undefined
}

/**
 * Renders <html> with the theme class, for apps that render the whole
 * document with React (TanStack Start, Next, React Router framework mode).
 * Place it inside `ThemeProvider`.
 *
 * Why: React 19 compares every attribute of <html> with its props when it
 * hydrates and logs a mismatch for the class the pre-paint script added, even
 * when you pass no className. While hydrating, this component reads that
 * class back from the DOM, so its props match what is there; after that it
 * renders `resolvedTheme`. No `suppressHydrationWarning` needed.
 *
 * React owns the whole class attribute: pass every <html> class through
 * `className`. Classes other code adds to <html> directly are removed the
 * next time the theme or `className` changes.
 *
 * Apps that mount into an element inside <body> (`createRoot` in a Vite SPA)
 * don't render <html> with React and don't need it.
 */
export function ThemeHtml({ className, ...props }: ThemeHtmlProps) {
  const { resolvedTheme } = useTheme()
  const hydrated = useHydrated()
  // The server can't know the theme: it renders no theme class. During
  // hydration (`typeof document` is only defined in the browser) use what
  // the script set, so the props match the DOM exactly.
  const theme = hydrated
    ? resolvedTheme
    : typeof document === "undefined"
      ? null
      : scriptTheme()
  return <html className={themeHtmlClassName(className, theme)} {...props} />
}

/** Reads the theme from the nearest `ThemeProvider`. */
export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used within a ThemeProvider")
  return context
}
