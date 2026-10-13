/**
 * `/playground/frame`: the sandboxed runtime for playground code. Loaded only
 * in `<iframe sandbox="allow-scripts">` (opaque origin: no access to the docs'
 * DOM, storage or cookies). Rendered by main.tsx before the docs app, without
 * the router, theme provider or any chrome.
 *
 * Protocol (see playground/protocol.ts): the frame posts `ready`; the parent
 * sends `code` + `theme`; the frame compiles and renders, then posts
 * `rendered` or `error`, plus `height` and captured `console` output.
 */
import { TriangleAlertIcon } from "lucide-react"
import {
  Component,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import {
  consoleArgs,
  nonceFromHash,
  parseParentMessage,
  truncate,
  type ConsoleLevel,
  type FrameMessage,
  type FrameTheme,
} from "@/playground/protocol"

interface Runtime {
  compile: (code: string) => ComponentType
  errorLine: (error: unknown) => number | undefined
  Providers: typeof import("@/playground/providers").Providers
}
type OutgoingMessage = {
  [T in FrameMessage["type"]]: Omit<Extract<FrameMessage, { type: T }>, "nonce">
}[FrameMessage["type"]]

let runtimePromise: Promise<Runtime> | null = null
/**
 * Sucrase + linker, the module scope (barrel, icons, recharts, TanStack Form,
 * zod) and the providers: three lazy chunks, fetched in parallel, never part
 * of the docs' main chunk.
 */
const loadRuntime = () =>
  (runtimePromise ??= Promise.all([
    import("@/playground/compile"),
    import("@/playground/scope"),
    import("@/playground/providers"),
  ]).then(([{ compile, errorLine }, { scope }, { Providers }]) => ({
    compile: (code: string) => compile(code, scope),
    errorLine,
    Providers,
  })))

const MAX_CONSOLE_PER_RUN = 300
const LEVELS: ConsoleLevel[] = ["log", "info", "warn", "error", "debug"]

interface Failure {
  message: string
  line?: number
  phase: "compile" | "runtime"
}

function applyTheme(theme: FrameTheme) {
  const root = document.documentElement
  root.classList.remove("light", "dark")
  root.classList.add(theme)
  root.style.colorScheme = theme
}

export function PlaygroundFrame() {
  const [nonce] = useState(() => nonceFromHash(window.location.hash))
  if (!nonce || window.parent === window) {
    return (
      <main className="p-6 text-sm text-muted-foreground">
        This page runs playground code for the Lapis docs. Open the{" "}
        <a className="underline" href="/playground">
          playground
        </a>{" "}
        instead.
      </main>
    )
  }
  return <FrameRunner nonce={nonce} />
}

function FrameRunner({ nonce }: { nonce: string }) {
  const [run, setRun] = useState<{ id: number; Component: ComponentType | null; failure: Failure | null }>({
    id: 0,
    Component: null,
    failure: null,
  })
  const [Providers, setProviders] = useState<Runtime["Providers"] | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const errorLineRef = useRef<Runtime["errorLine"]>(() => undefined)
  const consoleBudget = useRef(MAX_CONSOLE_PER_RUN)

  const post = useCallback(
    (message: OutgoingMessage) => window.parent.postMessage({ ...message, nonce }, window.location.origin),
    [nonce]
  )

  // Console capture, uncaught errors and the handshake.
  useEffect(() => {
    const originals = new Map<ConsoleLevel, (...args: unknown[]) => void>()
    for (const level of LEVELS) {
      const original = console[level].bind(console)
      originals.set(level, original)
      console[level] = (...args: unknown[]) => {
        original(...args)
        if (consoleBudget.current <= 0) return
        consoleBudget.current--
        post(
          consoleBudget.current === 0
            ? { type: "console", level: "warn", args: ["Too many console messages; the rest are hidden."] }
            : { type: "console", level, args: consoleArgs(args) }
        )
      }
    }

    const onError = (event: ErrorEvent) => {
      const message = event.error instanceof Error ? event.error.message : event.message
      const line = errorLineRef.current(event.error)
      post({ type: "error", message: truncate(`Uncaught: ${message}`), ...(line ? { line } : {}) })
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason.message : String(event.reason)
      post({ type: "error", message: truncate(`Unhandled promise rejection: ${reason}`) })
    }

    let latest = 0
    let lastCode: string | null = null
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return
      const message = parseParentMessage(event.data, nonce)
      if (!message) return
      applyTheme(message.theme)
      // Theme-only updates keep the running component (and its state).
      if (message.code === lastCode) return
      lastCode = message.code
      const id = ++latest
      void loadRuntime().then(
        (runtime) => {
          if (id !== latest) return
          errorLineRef.current = runtime.errorLine
          setProviders(() => runtime.Providers)
          consoleBudget.current = MAX_CONSOLE_PER_RUN
          try {
            const Component = runtime.compile(message.code)
            setRun({ id, Component, failure: null })
          } catch (error) {
            const failure: Failure = {
              message: truncate((error as Error)?.message ?? String(error)),
              line: runtime.errorLine(error),
              phase: "compile",
            }
            setRun({ id, Component: null, failure })
          }
        },
        () => {
          setRun({ id, Component: null, failure: { message: "The playground runtime failed to load.", phase: "compile" } })
        }
      )
    }

    window.addEventListener("error", onError)
    window.addEventListener("unhandledrejection", onRejection)
    window.addEventListener("message", onMessage)
    post({ type: "ready" })
    // Warm the runtime while the parent prepares the first message.
    void loadRuntime()
    return () => {
      for (const [level, original] of originals) console[level] = original
      window.removeEventListener("error", onError)
      window.removeEventListener("unhandledrejection", onRejection)
      window.removeEventListener("message", onMessage)
    }
  }, [nonce, post])

  // Compile failures are reported once per run.
  useEffect(() => {
    if (!run.failure) return
    const { message, line } = run.failure
    post({ type: "error", message, ...(line ? { line } : {}) })
  }, [run, post])

  // Content height, for parents that size the iframe to fit.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let last = -1
    const observer = new ResizeObserver(() => {
      const styles = getComputedStyle(stage.parentElement!)
      const padding = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom)
      const height = Math.ceil(stage.getBoundingClientRect().height + padding)
      if (height === last) return
      last = height
      post({ type: "height", height })
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [post])

  const { Component, failure } = run
  let content: ReactNode = null
  if (failure) content = <FailureAlert failure={failure} />
  else if (Component && Providers) {
    content = (
      <RunBoundary
        key={run.id}
        onError={(error) => {
          const line = errorLineRef.current(error)
          post({ type: "error", message: truncate(error.message), ...(line ? { line } : {}) })
        }}
      >
        <Providers>
          <Component />
          <Committed onCommit={() => post({ type: "rendered" })} />
        </Providers>
      </RunBoundary>
    )
  }

  return (
    <main
      data-testid="playground-frame"
      data-run={run.id}
      className="flex min-h-svh items-center justify-center bg-background p-8 text-foreground"
    >
      <div ref={stageRef} className="flex w-full min-w-0 justify-center">
        {content}
      </div>
    </main>
  )
}

function Committed({ onCommit }: { onCommit: () => void }) {
  const commit = useEffectEvent(onCommit)
  useEffect(() => commit(), [])
  return null
}

function FailureAlert({ failure }: { failure: Failure }) {
  return (
    <Alert variant="destructive" className="max-w-lg" data-testid="playground-frame-error">
      <TriangleAlertIcon />
      <AlertTitle>{failure.phase === "compile" ? "This code didn't compile" : "This preview failed to render"}</AlertTitle>
      <AlertDescription>
        {failure.message}
        {failure.line ? ` (line ${failure.line})` : ""}
      </AlertDescription>
    </Alert>
  )
}

class RunBoundary extends Component<
  { children: ReactNode; onError: (error: Error) => void },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error instanceof Error ? error : new Error(String(error)))
  }

  render() {
    if (this.state.error) {
      return <FailureAlert failure={{ message: this.state.error.message, phase: "runtime" }} />
    }
    return this.props.children
  }
}
