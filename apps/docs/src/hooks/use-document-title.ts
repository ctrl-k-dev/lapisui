import { useEffect } from "react"

const SITE = "Lapis"

/** Sets `document.title` to "<title> · Lapis" (or just "Lapis"). */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : `${SITE} design system`
  }, [title])
}
