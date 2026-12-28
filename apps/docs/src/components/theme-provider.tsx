import * as React from "react"

import { ThemeProvider as LapisThemeProvider } from "@ctrl-k/lapis-react/components/theme-provider"
import { ForcedThemeContext, type ResolvedTheme } from "@/hooks/use-theme"

type ThemeProviderProps = {
  children: React.ReactNode
  /** Initial forced theme (e.g. from `?theme=dark` on preview routes). */
  forcedTheme?: ResolvedTheme | null
}

/**
 * The Lapis ThemeProvider (key "lapis-theme", the default) plus a
 * docs-only extra: a forced preview theme that pages can set.
 */
export function ThemeProvider({ children, forcedTheme: initialForcedTheme = null }: ThemeProviderProps) {
  const [forcedTheme, setForcedTheme] = React.useState<ResolvedTheme | null>(initialForcedTheme)

  return (
    <LapisThemeProvider forcedTheme={forcedTheme} disableTransitionOnChange>
      <ForcedThemeContext.Provider value={setForcedTheme}>
        {children}
      </ForcedThemeContext.Provider>
    </LapisThemeProvider>
  )
}
