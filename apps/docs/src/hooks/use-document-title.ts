import { useEffect } from "react"

const SITE = "Lapis"
const DEFAULT_DESCRIPTION = "Lapis design system documentation"

function setMetaDescription(content: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!meta) {
    meta = document.createElement("meta")
    meta.name = "description"
    document.head.appendChild(meta)
  }
  meta.content = content
}

/**
 * Sets `document.title` to "<title> · Lapis" (or "Lapis design system") and
 * updates `<meta name="description">`.
 */
export function useDocumentTitle(title?: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : `${SITE} design system`
    setMetaDescription(description ?? DEFAULT_DESCRIPTION)
  }, [title, description])
}
