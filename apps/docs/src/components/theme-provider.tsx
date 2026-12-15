import * as React from "react"

import {
  ThemeProvider as LapisThemeProvider,
  useTheme as useLapisTheme,
} from "@ctrl-k/lapis-react/components/theme-provider"
import { ForcedThemeContext, type ResolvedTheme } from "@/hooks/use-theme"

type ThemeProviderProps = {
  children: React.ReactNode
  /** Initial forced theme (e.g. from `?theme=dark` on preview routes). */
  forcedTheme?: ResolvedTheme | null
}

/**
 * The Lapis ThemeProvider (key "lapis-theme", the default) plus two docs-only
 * extras: a forced preview theme that pages can set, and the "d" shortcut.
 */
export function ThemeProvider({ children, forcedTheme: initialForcedTheme = null }: ThemeProviderProps) {
  const [forcedTheme, setForcedTheme] = React.useState<ResolvedTheme | null>(initialForcedTheme)

  return (
    <LapisThemeProvider forcedTheme={forcedTheme} disableTransitionOnChange>
      <ForcedThemeContext.Provider value={setForcedTheme}>
        <ThemeShortcut />
        {children}
      </ForcedThemeContext.Provider>
    </LapisThemeProvider>
  )
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return target.closest("input, textarea, select, [contenteditable='true']") !== null
}

/** "d" flips between light and dark, unless a preview theme is forced. */
function ThemeShortcut() {
  const { resolvedTheme, forcedTheme, setTheme } = useLapisTheme()

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (isEditableTarget(event.target) || event.key.toLowerCase() !== "d") return
      if (forcedTheme) return
      setTheme(resolvedTheme === "dark" ? "light" : "dark")
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [resolvedTheme, forcedTheme, setTheme])

  return null
}
