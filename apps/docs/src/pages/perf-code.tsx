import { useMemo, useState } from "react"
import { useSearchParams } from "react-router"

import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { Code } from "@ctrl-k/lapis-react/components/code"

import { largeModule } from "@/lib/code-fixtures"
import { PAPER } from "@/lib/code-themes"

const MODES = ["auto", "light", "dark"] as const

/**
 * Test route for the Code performance suite, not linked from the docs:
 * `/perf/code?lines=100000&wrap&numbers`. `theme=custom` and `mode=dark`
 * are where the buttons start, `bubble` puts it in a user message.
 */
export function PerfCodePage() {
  const [params] = useSearchParams()
  const lines = Math.max(1, Number(params.get("lines") ?? 100_000))
  const code = useMemo(() => largeModule(lines), [lines])
  const [custom, setCustom] = useState(params.get("theme") === "custom")
  const [mode, setMode] = useState(() => MODES.find((mode) => mode === params.get("mode")) ?? "auto")
  const block = (
    <Code
      code={code}
      language="ts"
      title="client.ts"
      // In place, as an app might write it.
      theme={custom ? { light: PAPER.light, dark: PAPER.dark } : undefined}
      mode={mode}
      wrap={params.has("wrap")}
      showLineNumbers={params.has("numbers")}
    />
  )
  return (
    <main className="p-8">
      <button type="button" onClick={() => setCustom(!custom)}>
        Theme: {custom ? "Custom" : "Lapis"}
      </button>{" "}
      <button type="button" onClick={() => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]!)}>
        Mode: {mode}
      </button>
      {params.has("bubble") ? <ChatMessage role="user">{block}</ChatMessage> : block}
    </main>
  )
}
