export type ResolvedTheme = "light" | "dark"

/** Preview routes default to light so screenshots are deterministic. */
export function previewThemeFromSearch(search: string): ResolvedTheme {
  return new URLSearchParams(search).get("theme") === "dark" ? "dark" : "light"
}

export function isPreviewPath(pathname: string): boolean {
  return pathname.startsWith("/preview/")
}
