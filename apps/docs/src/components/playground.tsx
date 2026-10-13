import {
  ChevronRightIcon,
  ExternalLinkIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  RotateCcwIcon,
} from "lucide-react"
import { useEffect, useId, useState, type ReactNode } from "react"
import { useSearchParams } from "react-router"

import { Button, buttonVariants } from "@ctrl-k/lapis-react/components/button"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"
import { CodeBlock } from "@/components/code-block"
import { ControlField } from "@/components/control-field"
import { PreviewErrorBoundary } from "@/components/error-boundary"
import { useLocalStorage } from "@/hooks/use-local-storage"
import { BREAKPOINTS, useMediaQuery } from "@/hooks/use-media-query"
import { defaultValues, getScenario, previewPath } from "@/registry/scenario"
import type { ComponentDoc, ControlValues, Scenario } from "@/registry/types"

const SIDEBAR_STORAGE_KEY = "lapis-playground-controls-open"
/** Persisted preview/controls split (≥xl), via `useResizableLayout`. */
const PLAYGROUND_LAYOUT_ID = "lapis-playground"
const PREVIEW_PANEL_ID = "playground-preview-panel"
const CONTROLS_PANEL_ID = "playground-controls-panel"

/** `?scenario=<id>` selects the scenario; the first scenario is the default. */
export function useActiveScenario(doc: ComponentDoc) {
  const [searchParams, setSearchParams] = useSearchParams()
  const scenario = getScenario(doc, searchParams.get("scenario")) ?? doc.scenarios[0]

  function setScenario(id: string) {
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params)
        if (id === doc.scenarios[0].id) next.delete("scenario")
        else next.set("scenario", id)
        return next
      },
      { replace: true, preventScrollReset: true }
    )
  }

  return [scenario, setScenario] as const
}

export function Playground({ doc }: { doc: ComponentDoc }) {
  const [scenario, setScenario] = useActiveScenario(doc)
  const [controlsOpen, setControlsOpen] = useLocalStorage(SIDEBAR_STORAGE_KEY, true)

  return (
    <PlaygroundView
      // Reset control state whenever the component or scenario changes.
      key={`${doc.slug}:${scenario.id}`}
      doc={doc}
      scenario={scenario}
      onScenarioChange={setScenario}
      controlsOpen={controlsOpen}
      onControlsOpenChange={setControlsOpen}
    />
  )
}

function PlaygroundView({
  doc,
  scenario,
  onScenarioChange,
  controlsOpen,
  onControlsOpenChange,
}: {
  doc: ComponentDoc
  scenario: Scenario
  onScenarioChange: (id: string) => void
  controlsOpen: boolean
  onControlsOpenChange: (open: boolean) => void
}) {
  const [values, setValues] = useState<ControlValues>(() => defaultValues(scenario.controls))
  const idPrefix = useId()
  const controlsId = `${idPrefix}-controls`
  const headingId = `${idPrefix}-heading`
  const scenarioItems = doc.scenarios.map((s) => ({ label: s.name, value: s.id }))
  const code = scenario.code(values)
  const hasControls = scenario.controls.length > 0
  // ≥xl the controls strip is a collapsible resizable panel; below, plain flow layout.
  const resizable = useMediaQuery(BREAKPOINTS.xl)

  const main = (
    <div className="flex min-w-0 flex-1 flex-col">
      <div
        role="region"
        aria-label="Component preview"
        data-testid="playground-preview"
        data-scenario={scenario.id}
        className="flex min-h-80 flex-1 items-center justify-center overflow-auto bg-background p-8"
      >
        <PreviewErrorBoundary>{scenario.render(values)}</PreviewErrorBoundary>
      </div>
      {scenario.description && (
        <p className="border-t px-4 py-2 text-sm text-muted-foreground">
          {scenario.description}
        </p>
      )}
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
          <CodeBlock code={code} label={`${scenario.name} code`} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  )

  const controls = (
    <aside id={controlsId} aria-label="Props" data-testid="playground-controls" className="h-full">
      <ScrollArea className="sm:h-full sm:max-h-[36rem]">
        <form className="flex flex-col gap-3 p-4" onSubmit={(event) => event.preventDefault()}>
          <h3 className="text-xs font-medium text-muted-foreground">Props</h3>
          {hasControls ? (
            <FieldGroup className="gap-4">
              {scenario.controls.map((control) => (
                <ControlField
                  key={control.name}
                  control={control}
                  value={values[control.name] ?? control.defaultValue}
                  idPrefix={idPrefix}
                  onChange={(value) =>
                    setValues((current) => ({ ...current, [control.name]: value }))
                  }
                />
              ))}
            </FieldGroup>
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

        <div className="ml-auto flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Reset controls"
                  disabled={!hasControls}
                  onClick={() => setValues(defaultValues(scenario.controls))}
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
                <a
                  href={previewPath(doc.slug, scenario)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open isolated preview in a new tab"
                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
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
    </section>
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
      style={{ height: "auto" }}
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
