"use client"

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"

import {
  type Theme,
  useHydrated,
  useTheme,
} from "@ctrl-k/lapis-react/components/theme-provider"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@ctrl-k/lapis-react/components/toggle-group"

const OPTIONS = [
  { value: "light", Icon: SunIcon },
  { value: "dark", Icon: MoonIcon },
  { value: "system", Icon: MonitorIcon },
] as const

export type ThemeSwitchProps = {
  /** Accessible name of the group, e.g. "Theme". */
  label: string
  /** Accessible name of each option. Shown as text when `showLabels` is set. */
  labels: Record<Theme, string>
  /** Show the labels next to the icons. Default: icons only. */
  showLabels?: boolean
  className?: string
}

/**
 * A light/dark/system segmented control for the nearest `ThemeProvider`.
 * Pass translated text only: styling is built in.
 *
 * It shows and sets the stored choice. While the provider has a
 * `forcedTheme`, a click still stores the choice, which applies once the
 * forced theme is cleared.
 *
 * No option is pressed until hydration ends, because the server can't know
 * the stored choice. Rendering the default as pressed would show the wrong
 * option until the client takes over.
 */
export function ThemeSwitch({
  label,
  labels,
  showLabels = false,
  className,
}: ThemeSwitchProps) {
  const { theme, setTheme } = useTheme()
  const hydrated = useHydrated()

  return (
    <ToggleGroup
      data-slot="theme-switch"
      aria-label={label}
      variant="outline"
      size="sm"
      spacing={0}
      value={hydrated ? [theme] : []}
      onValueChange={(value) => {
        // Pressing the active option would empty the group; keep the choice.
        const [next] = value as Theme[]
        if (next) setTheme(next)
      }}
      className={className}
    >
      {OPTIONS.map(({ value, Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          aria-label={showLabels ? undefined : labels[value]}
        >
          <Icon data-icon={showLabels ? "inline-start" : undefined} aria-hidden />
          {showLabels ? labels[value] : null}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
