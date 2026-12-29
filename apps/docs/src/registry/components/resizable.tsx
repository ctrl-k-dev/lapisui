import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@ctrl-k/lapis-react/components/resizable"

import { control, defineComponent, defineScenario, jsx } from "../define"

const FRAME = "h-56 w-full max-w-md rounded-lg border"

function Pane({ label }: { label: string }) {
  return (
    <div className="flex h-full items-center justify-center p-2 text-sm font-medium wrap-anywhere">{label}</div>
  )
}

const pane = (label: string) =>
  jsx("div", { className: "flex h-full items-center justify-center p-2 text-sm font-medium wrap-anywhere" }, label)

export const resizableDoc = defineComponent({
  slug: "resizable",
  name: "Resizable",
  description: "Panels that users resize by dragging, or with the keyboard, along a separator.",
  category: "Layout",
  tags: ["split", "split view", "pane", "panel", "splitter", "drag", "layout"],
  importPath: "@ctrl-k/lapis",
  subpath: "resizable",
  imports: ["ResizablePanelGroup", "ResizablePanel", "ResizableHandle"],
  usage: [
    "Use for split views where people need to trade space between regions: a file tree beside an editor, a docs column beside a playground, an editor above a terminal.",
    "Put one `ResizableHandle` between each pair of `ResizablePanel`s; panels and handles must be direct children of `ResizablePanelGroup`.",
    "Sizes are strings for percentages (`defaultSize=\"30%\"`) and numbers for pixels (`minSize={240}`). Set a `minSize` on every panel so content never gets crushed.",
    "Give each panel an `id` and each handle an `aria-label` that names the regions it resizes, e.g. `aria-label=\"Resize sidebar\"`.",
    "Persist layouts with `useResizableLayout({ id })`: spread its `defaultLayout` and `onLayoutChanged` onto the group. It saves to `localStorage` under `react-resizable-panels:<id>`.",
    "Make a panel `collapsible` with a `collapsedSize` to let people hide it by dragging past `minSize`. Pair it with a visible toggle button that calls `collapse()` / `expand()` on a `useResizablePanelRef()` passed as `panelRef`.",
    "Resizing needs room. Below a breakpoint, stack the regions with normal flow layout instead of rendering a group.",
  ],
  scenarios: [
    defineScenario({
      id: "horizontal",
      name: "Horizontal",
      description: "Two side-by-side panels. Drag the separator, or focus it and use the arrow keys.",
      controls: [
        control.range("defaultSize", "First panel size (%)", 40, {
          min: 20,
          max: 80,
          step: 5,
          description: "`ResizablePanel` prop: initial size. Strings are percentages, numbers are pixels.",
          propType: "number | string",
        }),
        control.range("minSize", "Minimum size (%)", 20, {
          min: 10,
          max: 40,
          step: 5,
          description: "`ResizablePanel` prop: the panel can't be resized below this.",
          propType: "number | string",
        }),
        control.boolean("withHandle", "Show grip", false, {
          description: "`ResizableHandle` prop: renders a visible grip in the middle of the separator.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <ResizablePanelGroup
          key={`${p.defaultSize}-${p.minSize}`}
          orientation="horizontal"
          className={FRAME}
        >
          <ResizablePanel id="sidebar" defaultSize={`${p.defaultSize}%`} minSize={`${p.minSize}%`}>
            <Pane label="Sidebar" />
          </ResizablePanel>
          <ResizableHandle withHandle={p.withHandle} aria-label="Resize sidebar" />
          <ResizablePanel id="content" minSize={`${p.minSize}%`}>
            <Pane label="Content" />
          </ResizablePanel>
        </ResizablePanelGroup>
      ),
      code: (p) =>
        jsx("ResizablePanelGroup", { orientation: "horizontal", className: FRAME }, [
          jsx("ResizablePanel", { id: "sidebar", defaultSize: `${p.defaultSize}%`, minSize: `${p.minSize}%` }, [pane("Sidebar")]),
          jsx("ResizableHandle", { withHandle: p.withHandle || undefined, "aria-label": "Resize sidebar" }),
          jsx("ResizablePanel", { id: "content", minSize: `${p.minSize}%` }, [pane("Content")]),
        ]),
    }),
    defineScenario({
      id: "vertical",
      name: "Vertical",
      description: "Stacked panels, e.g. an editor above a terminal. Use the up and down arrow keys on the separator.",
      controls: [
        control.select("orientation", "Orientation", ["vertical", "horizontal"] as const, "vertical", {
          description: "`ResizablePanelGroup` prop: the direction panels are laid out and resized in.",
          propType: `"horizontal" | "vertical"`,
        }),
        control.range("defaultSize", "Top panel size (%)", 65, {
          min: 25,
          max: 75,
          step: 5,
          description: "`ResizablePanel` prop: initial size of the first panel.",
          propType: "number | string",
        }),
      ],
      render: (p) => (
        <ResizablePanelGroup key={`${p.orientation}-${p.defaultSize}`} orientation={p.orientation} className={FRAME}>
          <ResizablePanel id="editor" defaultSize={`${p.defaultSize}%`} minSize="25%">
            <Pane label="Editor" />
          </ResizablePanel>
          <ResizableHandle aria-label="Resize editor and terminal" />
          <ResizablePanel id="terminal" minSize="25%">
            <Pane label="Terminal" />
          </ResizablePanel>
        </ResizablePanelGroup>
      ),
      code: (p) =>
        jsx("ResizablePanelGroup", { orientation: p.orientation, className: FRAME }, [
          jsx("ResizablePanel", { id: "editor", defaultSize: `${p.defaultSize}%`, minSize: "25%" }, [pane("Editor")]),
          jsx("ResizableHandle", { "aria-label": "Resize editor and terminal" }),
          jsx("ResizablePanel", { id: "terminal", minSize: "25%" }, [pane("Terminal")]),
        ]),
    }),
    defineScenario({
      id: "with-handle-grip",
      name: "With handle grip",
      description: "Three panels with visible grips. The navigation panel collapses when dragged past its minimum size, or with Enter on its handle.",
      controls: [
        control.boolean("withHandle", "Show grip", true, {
          description: "`ResizableHandle` prop: renders a visible grip so the handle is easier to find.",
          propType: "boolean",
        }),
        control.boolean("collapsible", "Collapsible navigation", true, {
          description: "`ResizablePanel` prop: lets the panel collapse to `collapsedSize` when dragged below `minSize`.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <ResizablePanelGroup key={String(p.collapsible)} orientation="horizontal" className={FRAME}>
          <ResizablePanel id="nav" defaultSize="25%" minSize="20%" collapsible={p.collapsible} collapsedSize="0%">
            <Pane label="Nav" />
          </ResizablePanel>
          <ResizableHandle withHandle={p.withHandle} aria-label="Resize navigation" />
          <ResizablePanel id="main" defaultSize="50%" minSize="30%">
            <Pane label="Main" />
          </ResizablePanel>
          <ResizableHandle withHandle={p.withHandle} aria-label="Resize details" />
          <ResizablePanel id="details" defaultSize="25%" minSize="20%">
            <Pane label="Details" />
          </ResizablePanel>
        </ResizablePanelGroup>
      ),
      code: (p) =>
        jsx("ResizablePanelGroup", { orientation: "horizontal", className: FRAME }, [
          jsx(
            "ResizablePanel",
            { id: "nav", defaultSize: "25%", minSize: "20%", collapsible: p.collapsible || undefined, collapsedSize: p.collapsible ? "0%" : undefined },
            [pane("Nav")]
          ),
          jsx("ResizableHandle", { withHandle: p.withHandle || undefined, "aria-label": "Resize navigation" }),
          jsx("ResizablePanel", { id: "main", defaultSize: "50%", minSize: "30%" }, [pane("Main")]),
          jsx("ResizableHandle", { withHandle: p.withHandle || undefined, "aria-label": "Resize details" }),
          jsx("ResizablePanel", { id: "details", defaultSize: "25%", minSize: "20%" }, [pane("Details")]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the next handle. Handles are in the tab order between the panels they separate." },
      { key: "Arrow Left / Arrow Right", action: "On a handle in a horizontal group, shrinks or grows the panel before it." },
      { key: "Arrow Up / Arrow Down", action: "On a handle in a vertical group, shrinks or grows the panel above it." },
      { key: "Home / End", action: "Resizes the panel before the handle to its minimum or maximum size." },
      { key: "Enter", action: "If the panel before the handle is `collapsible`, collapses it, or expands it again to its previous size." },
      { key: "F6", action: "Moves focus to the next handle in the group." },
    ],
    aria: [
      "Each handle renders `role=\"separator\"` with `tabindex=\"0\"`, which makes it a focusable (interactive) separator.",
      "The handle exposes `aria-valuenow`, `aria-valuemin` and `aria-valuemax` (the size of the panel before it, as a percentage) and `aria-controls` pointing at that panel.",
      "`aria-orientation` is the opposite of the group: handles in a horizontal group are `vertical` separators.",
      "Handles have no accessible name of their own. Always pass `aria-label` naming what it resizes (\"Resize sidebar\"), so screen reader users hear more than \"separator, 40\".",
      "The grip rendered by `withHandle` is decorative and `aria-hidden`.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: every resize is possible from the keyboard; don't set `disabled` on handles you expect people to use.",
      "WCAG 2.5.7 Dragging Movements: provide a single-pointer alternative for important resizes, such as a button that collapses or expands a panel. Double-clicking a handle resets its panels to their default sizes.",
      "WCAG 2.4.7 Focus Visible: the handle shows a focus ring when focused from the keyboard. Keep it visible if you restyle the handle.",
      "WCAG 1.4.10 Reflow: a group fixes regions side by side. On narrow screens stack the content instead of rendering a group, so nothing scrolls horizontally at 320px.",
      "WCAG 1.4.11 Non-text Contrast: the 1px line uses `input`, which reaches 3:1 on the page background. Turn on `withHandle` when the handle should be easier to spot; the grip uses `muted-foreground`.",
    ],
  },
})
