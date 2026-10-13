import { useCallback, useSyncExternalStore } from "react"

/** Tailwind's default breakpoints, as media queries. */
export const BREAKPOINTS = {
  lg: "(min-width: 64rem)",
  xl: "(min-width: 80rem)",
} as const

/** `true` while the media query matches. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    [query]
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}
