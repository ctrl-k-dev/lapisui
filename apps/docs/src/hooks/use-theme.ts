import * as React from "react"

import {
  useTheme as useLapisTheme,
  type ResolvedTheme,
  type Theme,
  type ThemeContextValue,
} from "@ctrl-k/lapis-react/components/theme-provider"

export type { ResolvedTheme, Theme }

export type DocsThemeState = ThemeContextValue & {
  /** Overrides the user's theme until cleared with `null`. Never persisted. Used by preview routes and share links. */
  setForcedTheme: (theme: ResolvedTheme | null) => void
}

export const ForcedThemeContext = React.createContext<((theme: ResolvedTheme | null) => void) | undefined>(
  undefined,
)

/** Lapis `useTheme()` plus the docs-only forced (preview) theme. */
export function useTheme(): DocsThemeState {
  const theme = useLapisTheme()
  const setForcedTheme = React.useContext(ForcedThemeContext)
  if (setForcedTheme === undefined) throw new Error("useTheme must be used within the docs ThemeProvider")
  const { setTheme: setLapisTheme } = theme
  // An explicit choice ends a forced preview theme (e.g. from a share link).
  const setTheme = React.useCallback(
    (next: Theme) => {
      setLapisTheme(next)
      setForcedTheme(null)
    },
    [setLapisTheme, setForcedTheme],
  )
  return { ...theme, setTheme, setForcedTheme }
}
