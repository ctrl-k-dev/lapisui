import * as React from "react"

import {
  getHighlighter,
  loadHighlighter,
  subscribeHighlighters,
  type CodeLexer,
  type LiveLexer,
} from "@ctrl-k/lapis-react/lib/code-highlight"

/**
 * Lexes `code` once its highlighter has loaded. `lexer` is undefined
 * until then, when the language is unknown, and when loading or lexing fails. A
 * loaded highlighter lexes while rendering, so new text doesn't show plain first.
 *
 * `mode` is "live" for large text, which lexes in the background, and "off" for
 * text that stays plain.
 */
export function useCodeLexer(
  code: string,
  language: string | undefined,
  mode: "full" | "live" | "off"
): { lexer: CodeLexer | undefined; live: LiveLexer | undefined } {
  const large = mode === "live"
  // An opening Markdown fence that is still streaming has half a language name and no code.
  const wanted = mode !== "off" && code !== ""
  const highlighter = React.useSyncExternalStore(
    subscribeHighlighters,
    () => getHighlighter(language, large),
    () => undefined
  )
  React.useEffect(() => {
    if (wanted && language) void loadHighlighter(language, large)
  }, [wanted, language, large])

  const full = React.useMemo(() => {
    if (!wanted || large || !highlighter) return undefined
    try {
      return highlighter.lex(code)
    } catch {
      return undefined
    }
  }, [wanted, large, highlighter, code])

  const [live, setLive] = React.useState<LiveLexer>()
  const [, refresh] = React.useReducer((n: number) => n + 1, 0)
  const latest = React.useRef(code)
  // Layout effects, so old tokens are never painted over new text.
  React.useLayoutEffect(() => {
    latest.current = code
  }, [code])
  React.useLayoutEffect(() => {
    if (!large || !highlighter?.live) return
    let lexer: LiveLexer
    try {
      lexer = highlighter.live(latest.current, refresh)
    } catch {
      return
    }
    // It holds memory to free, so it can only be made in an effect.
    // oxlint-disable-next-line react/set-state-in-effect
    setLive(lexer)
    return () => {
      lexer.dispose()
      setLive(undefined)
    }
  }, [large, highlighter])
  React.useLayoutEffect(() => {
    if (live?.update(code)) refresh()
  }, [live, code])

  return { lexer: full ?? live, live }
}
