import { useEffect, useSyncExternalStore } from "react"

import { CodeBlock as LapisCodeBlock, type CodeBlockProps } from "@ctrl-k/lapis-react/components/code-block"
import { ensureLanguage, getTokens, getVersion, subscribe, type CodeLang } from "@/lib/highlighter"

export type { CodeLang }

const LANG_LABEL: Record<CodeLang, string> = {
  tsx: "TSX",
  ts: "TS",
  bash: "Bash",
  sh: "Shell",
  css: "CSS",
  json: "JSON",
  html: "HTML",
  yaml: "YAML",
}

/** Docs adapter that adds lazy Shiki highlighting to the public CodeBlock. */
export function CodeBlock({
  lang = "tsx",
  title,
  filename,
  ...props
}: Omit<CodeBlockProps, "language" | "tokens"> & {
  lang?: CodeLang
  /** Alias for the visible title. */
  filename?: string
}) {
  useSyncExternalStore(subscribe, getVersion, getVersion)
  const tokens = getTokens(props.code, lang)

  useEffect(() => ensureLanguage(lang), [lang])

  return (
    <LapisCodeBlock
      {...props}
      title={title ?? filename}
      language={LANG_LABEL[lang]}
      tokens={tokens ?? undefined}
    />
  )
}
