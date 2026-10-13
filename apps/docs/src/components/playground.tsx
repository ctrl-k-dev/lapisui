import {
  ChevronRightIcon,
  ExternalLinkIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  RotateCcwIcon,
} from "lucide-react"
import { useId, useState } from "react"
import { useSearchParams } from "react-router"

import { Button, buttonVariants } from "@ctrl-k/lapis-react/components/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible"
import { FieldGroup } from "@ctrl-k/lapis-react/components/field"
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
import { defaultValues, getScenario, previewPath } from "@/registry/scenario"
import type { ComponentDoc, ControlValues, Scenario } from "@/registry/types"

const SIDEBAR_STORAGE_KEY = "lapis-playground-controls-open"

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

      <div className="flex flex-col sm:flex-row">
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

        {controlsOpen && (
          <aside
            id={controlsId}
            aria-label="Props"
            data-testid="playground-controls"
            className="w-full shrink-0 border-t sm:w-60 sm:border-t-0 sm:border-l"
          >
            <ScrollArea className="sm:h-full sm:max-h-[36rem]">
              <form
                className="flex flex-col gap-3 p-4"
                onSubmit={(event) => event.preventDefault()}
              >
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
        )}
      </div>
    </section>
  )
}
