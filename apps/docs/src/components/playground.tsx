import {
  ChevronRightIcon,
  CodeXmlIcon,
  ExternalLinkIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  RotateCcwIcon,
  Share2Icon,
} from "lucide-react"
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react"
import { useNavigate } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible"
import { FieldGroup } from "@ctrl-k/lapis-react/components/field"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  useResizableLayout,
  useResizablePanelRef,
} from "@ctrl-k/lapis-react/components/resizable"
import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select"
import { toast } from "@ctrl-k/lapis-react/components/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"
import { useOverflows } from "@ctrl-k/lapis-react/hooks/use-overflows"
import { ButtonAnchor } from "@/components/button-link"
import { ControlField } from "@/components/control-field"
import { CopyButton } from "@/components/copy-button"
import { PreviewErrorBoundary } from "@/components/error-boundary"
import { useActiveScenario } from "@/hooks/use-active-scenario"
import { useTheme } from "@/hooks/use-theme"
import { useLocalStorage } from "@/hooks/use-local-storage"
import { BREAKPOINTS, useMediaQuery } from "@/hooks/use-media-query"
import {
  SHARE_OPEN_ERROR,
  ShareError,
  clearShareHash,
  encodeShare,
  readShareHash,
  type DetailShare,
  type ShareTheme,
} from "@/lib/share"
import { SandboxStatusText } from "@/playground/console-panel"
import { toExampleModule } from "@/playground/example-module"
import { LazyCodeEditor } from "@/playground/lazy-editor"
import { SandboxFrame } from "@/playground/sandbox-frame"
import { copyShareLink } from "@/playground/share-actions"
import { useSandbox } from "@/playground/use-sandbox"
import { defaultValues, getScenario, previewPath } from "@/registry/scenario"
import type { ComponentDoc, Control, ControlValue, ControlValues, Scenario } from "@/registry/types"

const SIDEBAR_STORAGE_KEY = "lapis-playground-controls-open"
/** Persisted preview/controls split (≥xl), via `useResizableLayout`. */
const PLAYGROUND_LAYOUT_ID = "lapis-playground"
const PREVIEW_PANEL_ID = "playground-preview-panel"
const CONTROLS_PANEL_ID = "playground-controls-panel"

/** Shared control values, kept only where they fit the scenario's controls. */
function sharedValues(controls: readonly Control[], props: DetailShare["props"]): ControlValues {
  const values = defaultValues(controls)
  if (!props) return values
  for (const control of controls) {
    const value: ControlValue | undefined = Object.hasOwn(props, control.name) ? props[control.name] : undefined
    if (value === undefined) continue
    const valid =
      control.type === "boolean"
        ? typeof value === "boolean"
        : control.type === "select"
          ? typeof value === "string" && control.options.includes(value)
          : control.type === "text"
            ? typeof value === "string"
            : typeof value === "number" &&
              (control.min === undefined || value >= control.min) &&
              (control.max === undefined || value <= control.max)
    if (valid) values[control.name] = value
  }
  return values
}

/** A `#s=` share for this component, read once on mount. */
function useDetailShare(doc: ComponentDoc, onScenario: (id: string) => void) {
  const [share, setShare] = useState(() => {
    const result = readShareHash(window.location.hash)
    return result.status === "ok" &&
      result.state.kind === "detail" &&
      result.state.slug === doc.slug &&
      getScenario(doc, result.state.scenario)
      ? result.state
      : null
  })
  // A shared theme is a preview for this visit: it is never persisted, and the
  // visitor's own theme returns when they leave the page.
  const [sharedTheme] = useState(() => (share && share.theme !== "system" ? share.theme : null))
  const { setForcedTheme } = useTheme()
  useEffect(() => {
    if (!sharedTheme) return
    setForcedTheme(sharedTheme)
    return () => setForcedTheme(null)
  }, [sharedTheme, setForcedTheme])

  const handled = useRef(false)
  useEffect(() => {
    if (handled.current) return
    handled.current = true
    const result = readShareHash(window.location.hash)
    if (result.status === "none") return
    clearShareHash()
    if (result.status === "error") {
      toast.add({ title: SHARE_OPEN_ERROR, description: result.error.message, type: "error" })
      return
    }
    const state = result.state
    if (state.kind !== "detail" || state.slug !== doc.slug) {
      toast.add({ title: SHARE_OPEN_ERROR, description: "That link is for a different page.", type: "error" })
      return
    }
    if (!getScenario(doc, state.scenario)) {
      toast.add({ title: SHARE_OPEN_ERROR, description: `${doc.name} has no "${state.scenario}" example.`, type: "error" })
      return
    }
    onScenario(state.scenario)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per mount
  }, [])

  return [share, () => setShare(null)] as const
}

export function Playground({ doc }: { doc: ComponentDoc }) {
  const [scenario, setScenario] = useActiveScenario(doc)
  const [controlsOpen, setControlsOpen] = useLocalStorage(SIDEBAR_STORAGE_KEY, true)
  const [share, consumeShare] = useDetailShare(doc, (id) => {
    if (id !== scenario.id) setScenario(id)
  })

  return (
    <PlaygroundView
      // Not keyed by scenario: that would remount the select and drop its focus.
      // `usePlaygroundState` resets what belongs to a scenario.
      key={doc.slug}
      doc={doc}
      scenario={scenario}
      onScenarioChange={setScenario}
      controlsOpen={controlsOpen}
      onControlsOpenChange={setControlsOpen}
      share={share?.scenario === scenario.id ? share : null}
      onShareApplied={consumeShare}
    />
  )
}

interface PlaygroundState {
  scenarioId: string
  values: ControlValues
  /**
   * `null`: rendered in the page from the control values. A string: the user
   * edited the code, and it runs in the sandboxed frame.
   */
  customCode: string | null
  shareLink: string | null
}

/** Control values and edited code. Starts over (from `share`, if any) when the scenario changes. */
function usePlaygroundState(scenario: Scenario, share: DetailShare | null) {
  const initial = (): PlaygroundState => ({
    scenarioId: scenario.id,
    values: sharedValues(scenario.controls, share?.props),
    customCode: share?.code ?? null,
    shareLink: null,
  })
  const [stored, setState] = useState(initial)
  let state = stored
  if (stored.scenarioId !== scenario.id) {
    // Adjusted during render, so a scenario never renders with another one's values.
    state = initial()
    setState(state)
  }
  return [state, (patch: Partial<PlaygroundState>) => setState((current) => ({ ...current, ...patch }))] as const
}

function PlaygroundView({
  doc,
  scenario,
  onScenarioChange,
  controlsOpen,
  onControlsOpenChange,
  share,
  onShareApplied,
}: {
  doc: ComponentDoc
  scenario: Scenario
  onScenarioChange: (id: string) => void
  controlsOpen: boolean
  onControlsOpenChange: (open: boolean) => void
  /** State from a share link, applied when its scenario first shows. */
  share: DetailShare | null
  onShareApplied: () => void
}) {
  const [{ values, customCode, shareLink }, update] = usePlaygroundState(scenario, share)
  const custom = customCode !== null
  const { theme, forcedTheme } = useTheme()
  // Re-sharing during a shared-theme visit keeps the theme being shown.
  const shareTheme: ShareTheme = forcedTheme ?? theme
  const navigate = useNavigate()
  const idPrefix = useId()
  const controlsId = `${idPrefix}-controls`
  const headingId = `${idPrefix}-heading`
  const scenarioItems = doc.scenarios.map((s) => ({ label: s.name, value: s.id }))
  const generated = useMemo(() => toExampleModule(scenario.code(values), doc.imports), [scenario, values, doc.imports])
  const code = customCode ?? generated
  const hasControls = scenario.controls.length > 0

  useEffect(() => {
    if (share) onShareApplied()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after the shared state is applied
  }, [share])

  function onCodeChange(next: string) {
    if (!custom && next === generated) return
    update({ customCode: next })
  }

  function shareState(): DetailShare {
    const base = { v: 1 as const, kind: "detail" as const, slug: doc.slug, scenario: scenario.id, theme: shareTheme }
    return custom ? { ...base, code: customCode } : { ...base, props: { ...values } }
  }

  async function copyLink() {
    const search = scenario.id === doc.scenarios[0].id ? "" : `?scenario=${encodeURIComponent(scenario.id)}`
    const url = await copyShareLink(`/components/${doc.slug}${search}`, shareState())
    if (url) update({ shareLink: url })
  }

  function openInPlayground() {
    try {
      const payload = encodeShare({ v: 1, kind: "playground", code, theme: shareTheme })
      void navigate(`/playground#s=${payload}`)
    } catch (error) {
      toast.add({
        title: "Couldn't open the playground",
        description: error instanceof ShareError ? error.message : "Something went wrong.",
        type: "error",
      })
    }
  }
  // ≥xl the controls strip is a collapsible resizable panel; below, plain flow layout.
  const resizable = useMediaQuery(BREAKPOINTS.xl)

  // Preview (with its caption) shares a row with the controls; the code sits
  // below that row at the playground's full width.
  const previewRef = useRef<HTMLDivElement>(null)
  const previewOverflows = useOverflows(previewRef, custom)
  const main = (
    <div className="flex min-w-0 flex-1 flex-col">
      {custom ? (
        <CustomPreview code={customCode} scenarioId={scenario.id} title={`${doc.name}: ${scenario.name} (edited code)`} />
      ) : (
        <div
          ref={previewRef}
          role="region"
          aria-label="Component preview"
          tabIndex={previewOverflows ? 0 : undefined}
          data-testid="playground-preview"
          data-scenario={scenario.id}
          data-mode="controls"
          className="flex min-h-80 flex-1 items-center justify-center overflow-auto bg-background p-8 outline-none focus-visible:ring-3 focus-visible:ring-ring/75 focus-visible:ring-inset"
        >
          <PreviewErrorBoundary key={scenario.id}>{scenario.render(values)}</PreviewErrorBoundary>
        </div>
      )}
      {scenario.description && (
        <p className="border-t px-4 py-2 text-sm text-muted-foreground">
          {scenario.description}
        </p>
      )}
    </div>
  )

  const codeSection = (
    <Collapsible defaultOpen className="border-t">
      <div className="flex items-center px-2 py-1">
        <CollapsibleTrigger
          render={<Button variant="ghost" size="sm" data-testid="playground-code-toggle" />}
        >
          <ChevronRightIcon
            data-icon="inline-start"
            className="transition-transform [[data-panel-open]>&]:rotate-90"
          />
          Code
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="px-2 pb-2">
        <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border bg-muted/50">
          <div className="flex items-center justify-between gap-2 border-b py-1 pr-2 pl-4">
            <span className="truncate font-mono text-xs text-muted-foreground">Example.tsx</span>
            <CopyButton value={code} />
          </div>
          <LazyCodeEditor
            // Its undo history belongs to one scenario.
            key={scenario.id}
            value={code}
            onChange={onCodeChange}
            label={`${scenario.name} code`}
            data-testid="playground-code-editor"
          />
        </div>
        {!custom && (
          <p className="px-2 pt-2 text-xs text-muted-foreground">
            Edit the code to try your own changes. The preview then runs your code in a sandbox.
          </p>
        )}
      </CollapsibleContent>
    </Collapsible>
  )

  const controls = (
    <aside id={controlsId} aria-label="Props" data-testid="playground-controls" className="h-full">
      <ScrollArea className="sm:h-full sm:max-h-[36rem]">
        <form className="flex flex-col gap-3 p-4" onSubmit={(event) => event.preventDefault()}>
          <h3 className="text-xs font-medium text-muted-foreground">Props</h3>
          {custom && (
            <p className="text-sm text-muted-foreground" data-testid="playground-controls-disabled">
              Controls are off while the preview runs your edited code.
            </p>
          )}
          {hasControls ? (
            <fieldset disabled={custom} className="contents">
              <FieldGroup className="gap-4">
                {scenario.controls.map((control) => (
                  <ControlField
                    key={control.name}
                    control={control}
                    value={values[control.name] ?? control.defaultValue}
                    idPrefix={idPrefix}
                    onChange={(value) =>
                      update({ values: { ...values, [control.name]: value } })
                    }
                  />
                ))}
              </FieldGroup>
            </fieldset>
          ) : (
            <p className="text-sm text-muted-foreground">This scenario has no controls.</p>
          )}
        </form>
      </ScrollArea>
    </aside>
  )

  return (
    <section
      aria-labelledby={headingId}
      data-testid="playground"
      className="flex flex-col overflow-hidden rounded-xl border bg-card text-card-foreground"
    >
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        <h2 id={headingId} className="sr-only">
          {doc.name} playground
        </h2>
        <Select
          items={scenarioItems}
          value={scenario.id}
          onValueChange={(id) => {
            if (id) onScenarioChange(id)
          }}
        >
          <SelectTrigger aria-label="Scenario" data-testid="scenario-select" className="min-w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start">
            <SelectGroup>
              {scenarioItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <Badge
          variant={custom ? "default" : "secondary"}
          data-testid="playground-mode"
          data-mode={custom ? "custom" : "controls"}
        >
          {custom ? "Edited code" : "Controls"}
        </Badge>
        {custom && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => update({ customCode: null })}
            data-testid="playground-reset-to-controls"
          >
            <RotateCcwIcon data-icon="inline-start" />
            Reset to controls
          </Button>
        )}

        <div className="ml-auto flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy share link"
                  onClick={copyLink}
                  data-testid="playground-share"
                  data-share-url={shareLink ?? undefined}
                />
              }
            >
              <Share2Icon />
            </TooltipTrigger>
            <TooltipContent>Copy share link</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open in playground"
                  onClick={openInPlayground}
                  data-testid="playground-open-in-playground"
                />
              }
            >
              <CodeXmlIcon />
            </TooltipTrigger>
            <TooltipContent>Open in playground</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Reset controls"
                  disabled={!hasControls || custom}
                  onClick={() => update({ values: defaultValues(scenario.controls) })}
                />
              }
            >
              <RotateCcwIcon />
            </TooltipTrigger>
            <TooltipContent>Reset controls</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              // A real link styled as a button: `Button nativeButton={false}` would add role="button".
              render={
                <ButtonAnchor
                  href={previewPath(doc.slug, scenario)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open isolated preview in a new tab"
                  variant="ghost"
                  size="icon-sm"
                />
              }
            >
              <ExternalLinkIcon />
            </TooltipTrigger>
            <TooltipContent>Open isolated preview</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={controlsOpen ? "Hide controls" : "Show controls"}
                  aria-expanded={controlsOpen}
                  aria-controls={controlsOpen ? controlsId : undefined}
                  data-testid="playground-sidebar-toggle"
                  onClick={() => onControlsOpenChange(!controlsOpen)}
                />
              }
            >
              {controlsOpen ? <PanelRightCloseIcon /> : <PanelRightOpenIcon />}
            </TooltipTrigger>
            <TooltipContent>{controlsOpen ? "Hide controls" : "Show controls"}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {resizable ? (
        <ResizablePlaygroundBody
          main={main}
          controls={controls}
          controlsOpen={controlsOpen}
          onControlsOpenChange={onControlsOpenChange}
        />
      ) : (
        <div className="flex flex-col sm:flex-row">
          {main}
          {controlsOpen && (
            <div className="w-full shrink-0 border-t sm:w-60 sm:border-t-0 sm:border-l">{controls}</div>
          )}
        </div>
      )}
      {codeSection}
    </section>
  )
}

const CUSTOM_MIN_HEIGHT = 320
const CUSTOM_MAX_HEIGHT = 720

/** Edited code, compiled and rendered in the sandboxed frame (see /playground/frame). */
function CustomPreview({ code, scenarioId, title }: { code: string; scenarioId: string; title: string }) {
  const { resolvedTheme } = useTheme()
  const sandbox = useSandbox({ code, theme: resolvedTheme })
  const height = Math.min(CUSTOM_MAX_HEIGHT, Math.max(CUSTOM_MIN_HEIGHT, sandbox.height ?? CUSTOM_MIN_HEIGHT))
  return (
    <div
      role="region"
      aria-label="Component preview"
      data-testid="playground-preview"
      data-scenario={scenarioId}
      data-mode="custom"
      data-status={sandbox.status}
      className="relative flex min-h-80 flex-1 flex-col bg-background"
    >
      <SandboxFrame frameProps={sandbox.frameProps} title={title} height={height} />
      <div className="flex items-center gap-2 border-t px-4 py-1.5">
        <SandboxStatusText status={sandbox.status} errorLine={sandbox.error?.line} />
        {sandbox.error && (
          <span className="min-w-0 truncate text-xs text-destructive" title={sandbox.error.message}>
            {sandbox.error.message}
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * Preview + controls as a horizontal resizable group. The controls panel is
 * collapsible, and its collapsed state is the same `controlsOpen` the toolbar
 * toggle uses: dragging (or Enter on the handle) updates the toggle, and the
 * toggle collapses or expands the panel.
 */
function ResizablePlaygroundBody({
  main,
  controls,
  controlsOpen,
  onControlsOpenChange,
}: {
  main: ReactNode
  controls: ReactNode
  controlsOpen: boolean
  onControlsOpenChange: (open: boolean) => void
}) {
  const panelRef = useResizablePanelRef()
  const saved = useResizableLayout({ id: PLAYGROUND_LAYOUT_ID, onlySaveAfterUserInteractions: true })
  // The toggle state wins on mount: start collapsed if it says so, and ignore a
  // saved layout whose controls were collapsed when the toggle says open.
  const [defaultLayout] = useState(() => {
    if (!controlsOpen) return { [PREVIEW_PANEL_ID]: 100, [CONTROLS_PANEL_ID]: 0 }
    const stored = saved.defaultLayout
    return stored && (stored[CONTROLS_PANEL_ID] ?? 0) > 0 ? stored : undefined
  })

  // Toggle -> panel.
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    if (controlsOpen && panel.isCollapsed()) panel.expand()
    else if (!controlsOpen && !panel.isCollapsed()) panel.collapse()
  }, [controlsOpen, panelRef])

  return (
    <ResizablePanelGroup
      id="playground-layout"
      orientation="horizontal"
      defaultLayout={defaultLayout}
      onLayoutChanged={saved.onLayoutChanged}
      // react-resizable-panels sets `height: 100%` inline; `!` beats it.
      className="h-auto!"
    >
      <ResizablePanel id={PREVIEW_PANEL_ID} minSize="160px" className="flex">
        {main}
      </ResizablePanel>
      <ResizableHandle
        id="playground-controls-handle"
        withHandle
        aria-label="Resize preview and controls"
      />
      <ResizablePanel
        id={CONTROLS_PANEL_ID}
        panelRef={panelRef}
        defaultSize="240px"
        minSize="160px"
        maxSize="60%"
        collapsible
        collapsedSize="0px"
        groupResizeBehavior="preserve-pixel-size"
        // Panel -> toggle. Skip the initial measurement (no previous size).
        onResize={(size, _id, previous) => {
          if (!previous) return
          const open = size.inPixels > 0.5
          if (open !== controlsOpen) onControlsOpenChange(open)
        }}
      >
        {/* Unmounted when collapsed, so hidden controls leave the tab order. */}
        {controlsOpen && controls}
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
