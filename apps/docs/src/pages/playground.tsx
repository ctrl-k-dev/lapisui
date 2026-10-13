import { DownloadIcon, MonitorIcon, MoonIcon, RotateCcwIcon, Share2Icon, ShieldIcon, SunIcon } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  useResizableLayout,
} from "@ctrl-k/lapis-react/components/resizable"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select"
import { toast } from "@ctrl-k/lapis-react/components/toast"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { BREAKPOINTS, useMediaQuery } from "@/hooks/use-media-query"
import { SHARE_OPEN_ERROR, readShareHash, type ShareTheme } from "@/lib/share"
import { ConsolePanel, SandboxStatusText } from "@/playground/console-panel"
import { LazyCodeEditor } from "@/playground/lazy-editor"
import { SandboxFrame } from "@/playground/sandbox-frame"
import { copyShareLink, downloadFile } from "@/playground/share-actions"
import { DEFAULT_TEMPLATE, TEMPLATES, getTemplate } from "@/playground/templates"
import { useSandbox } from "@/playground/use-sandbox"

export const PLAYGROUND_CODE_KEY = "lapis-playground-code"
const LAYOUT_ID = "lapis-playground-page"
const DARK_QUERY = "(prefers-color-scheme: dark)"

const THEMES = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const

interface Initial {
  code: string
  theme: ShareTheme
  templateId: string | null
  fromShare: boolean
}

function readInitial(): Initial {
  const shared = readShareHash(window.location.hash)
  if (shared.status === "ok" && shared.state.kind === "playground") {
    return { code: shared.state.code, theme: shared.state.theme, templateId: null, fromShare: true }
  }
  let stored: string | null = null
  try {
    stored = localStorage.getItem(PLAYGROUND_CODE_KEY)
  } catch {
    // Storage unavailable.
  }
  return { code: stored ?? DEFAULT_TEMPLATE.code, theme: "system", templateId: stored ? null : DEFAULT_TEMPLATE.id, fromShare: false }
}

export function PlaygroundPage() {
  useDocumentTitle("Playground", "Write and share Lapis code: a live editor with a sandboxed preview and starter templates.")
  const [initial] = useState(readInitial)
  const [code, setCode] = useState(initial.code)
  const [templateId, setTemplateId] = useState<string | null>(initial.templateId)
  const [theme, setTheme] = useState<ShareTheme>(initial.theme)
  const [fromShare, setFromShare] = useState(initial.fromShare)
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [shareLink, setShareLink] = useState<string | null>(null)
  const prefersDark = useMediaQuery(DARK_QUERY)
  const resolvedTheme = theme === "system" ? (prefersDark ? "dark" : "light") : theme
  const sandbox = useSandbox({ code, theme: resolvedTheme })
  const wide = useMediaQuery(BREAKPOINTS.lg)

  // A broken or foreign share link: say so once, then fall back to local code.
  const reported = useRef(false)
  useEffect(() => {
    if (reported.current) return
    reported.current = true
    const shared = readShareHash(window.location.hash)
    if (shared.status === "error") {
      toast.add({ title: SHARE_OPEN_ERROR, description: shared.error.message, type: "error" })
    } else if (shared.status === "ok" && shared.state.kind !== "playground") {
      toast.add({ title: SHARE_OPEN_ERROR, description: "That link is for a component page.", type: "error" })
    }
  }, [])

  // Remember the last code, except while showing someone else's shared code.
  useEffect(() => {
    if (fromShare) return
    try {
      localStorage.setItem(PLAYGROUND_CODE_KEY, code)
    } catch {
      // Storage full or unavailable: the code still lives in the editor.
    }
  }, [code, fromShare])

  // Surface new errors in the console drawer (state adjusted during render).
  const [seenError, setSeenError] = useState(sandbox.error)
  if (sandbox.error !== seenError) {
    setSeenError(sandbox.error)
    if (sandbox.error) setConsoleOpen(true)
  }

  function pickTemplate(id: string) {
    const template = getTemplate(id)
    if (!template) return
    setTemplateId(id)
    setCode(template.code)
    setFromShare(false)
  }

  function reset() {
    pickTemplate(templateId ?? DEFAULT_TEMPLATE.id)
    toast.add({ title: "Code reset", type: "info" })
  }

  async function share() {
    const url = await copyShareLink("/playground", { v: 1, kind: "playground", code, theme })
    if (url) setShareLink(url)
  }

  const header = (
    <div className="flex flex-col gap-3 border-b p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-heading text-xl font-semibold tracking-tight">Playground</h1>
        <SandboxStatusText status={sandbox.status} errorLine={sandbox.error?.line} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={TEMPLATES.map((t) => ({ label: t.name, value: t.id }))}
          value={templateId}
          onValueChange={(id) => {
            if (id) pickTemplate(id)
          }}
        >
          <SelectTrigger aria-label="Template" data-testid="playground-template" className="min-w-52">
            <SelectValue placeholder="Choose a template" />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start">
            <SelectGroup>
              {TEMPLATES.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {template.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <ToggleGroup
          aria-label="Preview theme"
          variant="outline"
          size="sm"
          value={[theme]}
          onValueChange={(next) => {
            if (next[0]) setTheme(next[0] as ShareTheme)
          }}
          data-testid="playground-theme"
        >
          {THEMES.map(({ value, label, icon: Icon }) => (
            <Tooltip key={value}>
              <TooltipTrigger render={<ToggleGroupItem value={value} aria-label={`${label} preview`} />}>
                <Icon />
              </TooltipTrigger>
              <TooltipContent>{label} preview</TooltipContent>
            </Tooltip>
          ))}
        </ToggleGroup>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Button variant="outline" size="sm" onClick={reset} data-testid="playground-reset">
            <RotateCcwIcon data-icon="inline-start" />
            Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadFile("playground.tsx", code)}
            data-testid="playground-download"
          >
            <DownloadIcon data-icon="inline-start" />
            Download .tsx
          </Button>
          <Button size="sm" onClick={share} data-testid="playground-share" data-share-url={shareLink ?? undefined}>
            <Share2Icon data-icon="inline-start" />
            Share
          </Button>
        </div>
      </div>
      {fromShare ? (
        <Alert data-testid="playground-shared-notice">
          <ShieldIcon />
          <AlertTitle>You opened a shared link</AlertTitle>
          <AlertDescription>
            This code came from the link, not from Lapis. It runs in a sandboxed frame that can't reach this site, but read it
            before you interact with the preview. Your own saved code is kept until you edit here or pick a template.
          </AlertDescription>
        </Alert>
      ) : (
        <p className="flex items-start gap-2 text-xs text-muted-foreground" data-testid="playground-security-note">
          <ShieldIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span>
            Code runs in a sandboxed iframe with no access to this site, your storage or cookies. Share links contain the
            full code: review links from people you don&apos;t know before opening them. Hosting these docs? The frame
            loads scripts from origin <code>null</code>, so serve <code>/assets/*</code> with{" "}
            <code>Access-Control-Allow-Origin: *</code>.
          </span>
        </p>
      )}
    </div>
  )

  const editor = (
    <section aria-label="Code" className="flex h-full min-h-0 min-w-0 flex-col bg-muted/50">
      <LazyCodeEditor
        value={code}
        onChange={(next) => {
          setCode(next)
          setFromShare(false)
        }}
        label="Playground code"
        fill
        data-testid="playground-code-editor"
      />
    </section>
  )

  const preview = (
    <section aria-label="Preview" className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="min-h-0 flex-1" data-testid="playground-preview" data-status={sandbox.status}>
        <SandboxFrame frameProps={sandbox.frameProps} title="Playground preview" className="h-full" />
      </div>
      <ConsolePanel
        logs={sandbox.logs}
        open={consoleOpen}
        onOpenChange={setConsoleOpen}
        onClear={sandbox.clearLogs}
      />
    </section>
  )

  return (
    <div className="flex flex-col lg:h-[calc(100svh-3.5rem)]" data-testid="playground-page">
      {header}
      {wide ? (
        <PlaygroundSplit editor={editor} preview={preview} />
      ) : (
        <div className="flex flex-col" data-layout="stacked">
          <div className="h-[22rem] border-b">{editor}</div>
          <div className="h-[26rem]">{preview}</div>
        </div>
      )}
    </div>
  )
}

function PlaygroundSplit({ editor, preview }: { editor: ReactNode; preview: ReactNode }) {
  const layout = useResizableLayout({ id: LAYOUT_ID, onlySaveAfterUserInteractions: true })
  return (
    <ResizablePanelGroup
      id="playground-page-layout"
      orientation="horizontal"
      defaultLayout={layout.defaultLayout}
      onLayoutChanged={layout.onLayoutChanged}
      className="min-h-0 flex-1"
      data-layout="split"
    >
      <ResizablePanel id="playground-editor-panel" defaultSize="50%" minSize="25%">
        {editor}
      </ResizablePanel>
      <ResizableHandle id="playground-page-handle" withHandle aria-label="Resize editor and preview" />
      <ResizablePanel id="playground-preview-panel" defaultSize="50%" minSize="25%">
        {preview}
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
