import * as React from "react"

export type Theme = "dark" | "light" | "system"
export type ResolvedTheme = "dark" | "light"

export type ThemeProviderState = {
  theme: Theme
  /** The theme actually applied to `<html>`: never "system". */
  resolvedTheme: ResolvedTheme
  /** The preview theme overriding `theme`, if any. */
  forcedTheme: ResolvedTheme | null
  setTheme: (theme: Theme) => void
  /** Overrides the user's theme until cleared with `null`. Never persisted. Used by preview routes and share links. */
  setForcedTheme: (theme: ResolvedTheme | null) => void
}

export const ThemeProviderContext = React.createContext<ThemeProviderState | undefined>(undefined)

export function useTheme() {
  const context = React.useContext(ThemeProviderContext)

  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider")
  }

  return context
}
