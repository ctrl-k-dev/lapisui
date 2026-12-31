import { useRef, useState, type ReactNode } from "react"
import { DownloadIcon, FilterIcon, GitCompareIcon, SearchIcon } from "lucide-react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button, buttonVariants } from "@ctrl-k/lapis-react/components/button"
import { ButtonGroup } from "@ctrl-k/lapis-react/components/button-group"
import {
  Callout,
  CalloutActions,
  CalloutBeacon,
  CalloutClose,
  CalloutDescription,
  type CalloutVariant,
} from "@ctrl-k/lapis-react/components/callout"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@ctrl-k/lapis-react/components/dialog"
import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = ["feature", "experimental", "alpha", "beta", "preview"] as const
const SIDES = ["bottom", "top", "inline-start", "inline-end"] as const
const ALIGNS = ["start", "center", "end"] as const

const title = (defaultValue: string) =>
  control.text("title", "Title", defaultValue, {
    description: "The heading. It is also in the announcement and in the beacon's name, so it is a plain string.",
  })
const description = (defaultValue: string) =>
  control.text("description", "Description", defaultValue, {
    description: "Content of `CalloutDescription`.",
    propType: "—",
  })

/**
 * Room for the popup below its control, so it doesn't cover the text around the
 * example, and a way back once it is dismissed. Neither is in the code shown.
 * The thumbnail on the components page is inert, and nothing opens in it.
 */
function Stage({ onShowAgain, children }: { onShowAgain?: () => void; children: ReactNode }) {
  return (
    <div className="flex min-h-56 max-w-full flex-col items-center justify-between gap-4 in-[[inert]]:min-h-0">
      {children}
      {onShowAgain && (
        <Button variant="ghost" size="sm" onClick={onShowAgain}>
          Show again
        </Button>
      )}
    </div>
  )
}

function useSeenList() {
  const [seen, setSeen] = useState<string[]>([])
  return {
    has: (id: string) => seen.includes(id),
    mark: (id: string) => setSeen((ids) => [...ids, id]),
    showAgain: seen.length ? () => setSeen([]) : undefined,
  }
}

/* ------------------------------------------------------------------ */

function FeatureDemo(p: {
  variant: CalloutVariant
  title: string
  description: string
  side: (typeof SIDES)[number]
  align: (typeof ALIGNS)[number]
  active: boolean
}) {
  const searchRef = useRef<HTMLButtonElement>(null)
  const [seen, setSeen] = useState(!p.active)
  return (
    <Stage onShowAgain={seen ? () => setSeen(false) : undefined}>
      <Button ref={searchRef} variant="outline">
        <SearchIcon data-icon="inline-start" />
        Search logs
      </Button>
      <Callout
        variant={p.variant}
        anchor={searchRef}
        title={p.title}
        side={p.side}
        align={p.align}
        active={!seen}
        onDismiss={() => setSeen(true)}
      >
        <CalloutDescription>{p.description}</CalloutDescription>
        <CalloutActions>
          <a className={buttonVariants({ variant: "link", size: "sm" })} href="#log-search">
            Learn more
          </a>
          <CalloutClose />
        </CalloutActions>
      </Callout>
    </Stage>
  )
}

const LEARN_MORE = (href: string, text = "Learn more") =>
  jsx("a", { className: expr(`buttonVariants({ variant: "link", size: "sm" })`), href }, text)

/* ------------------------------------------------------------------ */

const STAGES = {
  experimental: {
    word: "Experimental",
    use: "For something you may still drop",
    control: "Group lines",
    title: "Similar lines, grouped",
    description: "Folds repeated lines into one. This is an experiment and may go away.",
  },
  alpha: {
    word: "Alpha",
    use: "For an early version with parts missing",
    control: "Live tail",
    title: "Live tail",
    description: "Follow a run while it is still going. Search doesn't work here yet.",
  },
  beta: {
    word: "Beta",
    use: "For a complete version that you are still fixing",
    control: "Compare runs",
    title: "Compare two runs",
    description: "See which steps got slower. Tell us if a number looks wrong.",
  },
  preview: {
    word: "Preview",
    use: "For an early look at something that will launch",
    control: "New editor",
    title: "Try the new editor",
    description: "It replaces the current editor in March. You can switch back at any time.",
  },
} as const

function StageDemo(p: { variant: keyof typeof STAGES; title: string; description: string }) {
  const { word, control: name } = STAGES[p.variant]
  const ref = useRef<HTMLButtonElement>(null)
  const [seen, setSeen] = useState(false)
  return (
    <Stage onShowAgain={seen ? () => setSeen(false) : undefined}>
      <Button ref={ref} variant="outline">
        {name}
        <Badge variant="secondary">{word}</Badge>
      </Button>
      <Callout variant={p.variant} anchor={ref} title={p.title} active={!seen} onDismiss={() => setSeen(true)}>
        <CalloutDescription>{p.description}</CalloutDescription>
        <CalloutActions>
          <CalloutClose />
        </CalloutActions>
      </Callout>
    </Stage>
  )
}

const stageScenario = (variant: keyof typeof STAGES) => {
  const stage = STAGES[variant]
  return defineScenario({
    id: variant,
    name: stage.word,
    description: `${stage.use}. The Badge stays on the button after the callout is dismissed.`,
    controls: [title(stage.title), description(stage.description)],
    render: (p) => <StageDemo variant={variant} {...p} />,
    code: (p) =>
      [
        "const buttonRef = useRef<HTMLButtonElement>(null)",
        "const [seen, setSeen] = useState(false)",
        "",
        jsx("", {}, [
          jsx("Button", { ref: expr("buttonRef"), variant: "outline" }, [
            stage.control,
            `<Badge variant="secondary">${stage.word}</Badge>`,
          ]),
          jsx(
            "Callout",
            { variant, anchor: expr("buttonRef"), title: p.title, active: expr("!seen"), onDismiss: expr("() => setSeen(true)") },
            [jsx("CalloutDescription", {}, p.description), jsx("CalloutActions", {}, "<CalloutClose />")]
          ),
        ]),
      ].join("\n"),
  })
}

/* ------------------------------------------------------------------ */

function ToolbarDemo() {
  const filterRef = useRef<HTMLButtonElement>(null)
  const compareRef = useRef<HTMLButtonElement>(null)
  const exportRef = useRef<HTMLButtonElement>(null)
  const seen = useSeenList()
  return (
    <Stage onShowAgain={seen.showAgain}>
      <ButtonGroup aria-label="Log tools">
        <Button ref={filterRef} variant="outline">
          <FilterIcon data-icon="inline-start" />
          Filter
        </Button>
        <CalloutBeacon
          anchor={filterRef}
          title="Saved filters"
          active={!seen.has("filters")}
          onDismiss={() => seen.mark("filters")}
        >
          <CalloutDescription>Save a filter and use it again on any run.</CalloutDescription>
          <CalloutActions>
            <CalloutClose />
          </CalloutActions>
        </CalloutBeacon>
        <Button ref={compareRef} variant="outline">
          <GitCompareIcon data-icon="inline-start" />
          Compare
        </Button>
        <CalloutBeacon
          variant="beta"
          anchor={compareRef}
          title="Compare two runs"
          active={!seen.has("compare")}
          onDismiss={() => seen.mark("compare")}
        >
          <CalloutDescription>See which steps got slower.</CalloutDescription>
          <CalloutActions>
            <CalloutClose />
          </CalloutActions>
        </CalloutBeacon>
        <Button ref={exportRef} variant="outline">
          <DownloadIcon data-icon="inline-start" />
          Export
        </Button>
        <CalloutBeacon
          anchor={exportRef}
          title="CSV export"
          active={!seen.has("csv")}
          onDismiss={() => seen.mark("csv")}
        >
          <CalloutDescription>Download the log as a spreadsheet.</CalloutDescription>
          <CalloutActions>
            <CalloutClose />
          </CalloutActions>
        </CalloutBeacon>
      </ButtonGroup>
    </Stage>
  )
}

const TOOLBAR_CODE = `const filterRef = useRef<HTMLButtonElement>(null)
const compareRef = useRef<HTMLButtonElement>(null)
const exportRef = useRef<HTMLButtonElement>(null)
const [seen, setSeen] = useState<string[]>([])
const markSeen = (id: string) => setSeen((ids) => [...ids, id])

<ButtonGroup aria-label="Log tools">
  <Button ref={filterRef} variant="outline">
    <FilterIcon data-icon="inline-start" />
    Filter
  </Button>
  <CalloutBeacon
    anchor={filterRef}
    title="Saved filters"
    active={!seen.includes("filters")}
    onDismiss={() => markSeen("filters")}
  >
    <CalloutDescription>Save a filter and use it again on any run.</CalloutDescription>
    <CalloutActions>
      <CalloutClose />
    </CalloutActions>
  </CalloutBeacon>
  <Button ref={compareRef} variant="outline">
    <GitCompareIcon data-icon="inline-start" />
    Compare
  </Button>
  <CalloutBeacon
    variant="beta"
    anchor={compareRef}
    title="Compare two runs"
    active={!seen.includes("compare")}
    onDismiss={() => markSeen("compare")}
  >
    <CalloutDescription>See which steps got slower.</CalloutDescription>
    <CalloutActions>
      <CalloutClose />
    </CalloutActions>
  </CalloutBeacon>
  <Button ref={exportRef} variant="outline">
    <DownloadIcon data-icon="inline-start" />
    Export
  </Button>
  <CalloutBeacon
    anchor={exportRef}
    title="CSV export"
    active={!seen.includes("csv")}
    onDismiss={() => markSeen("csv")}
  >
    <CalloutDescription>Download the log as a spreadsheet.</CalloutDescription>
    <CalloutActions>
      <CalloutClose />
    </CalloutActions>
  </CalloutBeacon>
</ButtonGroup>`

/* ------------------------------------------------------------------ */

function CompetingDemo(p: { priority: number }) {
  const filterRef = useRef<HTMLButtonElement>(null)
  const compareRef = useRef<HTMLButtonElement>(null)
  const seen = useSeenList()
  return (
    <Stage onShowAgain={seen.showAgain}>
      <div className="flex gap-3">
        <Button ref={filterRef} variant="outline">
          Filter
        </Button>
        <Callout
          anchor={filterRef}
          title="Saved filters"
          active={!seen.has("filters")}
          onDismiss={() => seen.mark("filters")}
        >
          <CalloutDescription>Save a filter and use it again on any run.</CalloutDescription>
          <CalloutActions>
            <CalloutClose />
          </CalloutActions>
        </Callout>
        <Button ref={compareRef} variant="outline">
          Compare
        </Button>
        <Callout
          variant="beta"
          priority={p.priority}
          anchor={compareRef}
          title="Compare two runs"
          active={!seen.has("compare")}
          onDismiss={() => seen.mark("compare")}
        >
          <CalloutDescription>See which steps got slower.</CalloutDescription>
          <CalloutActions>
            <CalloutClose />
          </CalloutActions>
        </Callout>
      </div>
    </Stage>
  )
}

const competingCode = (priority: number) => `const filterRef = useRef<HTMLButtonElement>(null)
const compareRef = useRef<HTMLButtonElement>(null)
const [seen, setSeen] = useState<string[]>([])
const markSeen = (id: string) => setSeen((ids) => [...ids, id])

<div className="flex gap-3">
  <Button ref={filterRef} variant="outline">Filter</Button>
  <Callout
    anchor={filterRef}
    title="Saved filters"
    active={!seen.includes("filters")}
    onDismiss={() => markSeen("filters")}
  >
    <CalloutDescription>Save a filter and use it again on any run.</CalloutDescription>
    <CalloutActions>
      <CalloutClose />
    </CalloutActions>
  </Callout>
  <Button ref={compareRef} variant="outline">Compare</Button>
  <Callout
    variant="beta"${priority ? `\n    priority={${priority}}` : ""}
    anchor={compareRef}
    title="Compare two runs"
    active={!seen.includes("compare")}
    onDismiss={() => markSeen("compare")}
  >
    <CalloutDescription>See which steps got slower.</CalloutDescription>
    <CalloutActions>
      <CalloutClose />
    </CalloutActions>
  </Callout>
</div>`

/* ------------------------------------------------------------------ */

const SEEN_KEY = "seen-callout-csv-export"

/** The same as in REMEMBER_CODE, plus a way to forget. */
function useSeen(key: string) {
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(key) === "yes"
    } catch {
      return false
    }
  })
  function save(next: boolean) {
    setSeen(next)
    try {
      if (next) localStorage.setItem(key, "yes")
      else localStorage.removeItem(key)
    } catch {
      // Storage is blocked or full.
    }
  }
  return [seen, () => save(true), () => save(false)] as const
}

function RememberDemo() {
  const exportRef = useRef<HTMLButtonElement>(null)
  const [seen, markSeen, forget] = useSeen(SEEN_KEY)
  return (
    <Stage onShowAgain={seen ? forget : undefined}>
      <Button ref={exportRef} variant="outline">
        Export
      </Button>
      <Callout anchor={exportRef} title="CSV export" active={!seen} onDismiss={markSeen}>
        <CalloutDescription>Download any table as a spreadsheet.</CalloutDescription>
        <CalloutActions>
          <CalloutClose />
        </CalloutActions>
      </Callout>
    </Stage>
  )
}

const REMEMBER_CODE = `/** Whether this person has dismissed something, remembered in this browser. */
function useSeen(key: string) {
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(key) === "yes"
    } catch {
      return false // On the server, or storage is blocked.
    }
  })
  function markSeen() {
    setSeen(true)
    try {
      localStorage.setItem(key, "yes")
    } catch {
      // Storage is blocked or full, so it shows again on the next visit.
    }
  }
  return [seen, markSeen] as const
}

export function ExportButton() {
  const exportRef = useRef<HTMLButtonElement>(null)
  const [seen, markSeen] = useSeen("${SEEN_KEY}")
  return (
    <>
      <Button ref={exportRef} variant="outline">Export</Button>
      <Callout anchor={exportRef} title="CSV export" active={!seen} onDismiss={markSeen}>
        <CalloutDescription>Download any table as a spreadsheet.</CalloutDescription>
        <CalloutActions>
          <CalloutClose />
        </CalloutActions>
      </Callout>
    </>
  )
}`

/* ------------------------------------------------------------------ */

const GERMAN = {
  description: "Sie sehen auf einen Blick, welche Schritte langsamer geworden sind.",
  more: "Weitere Informationen",
  close: "Verstanden",
}

function TranslatedDemo(p: { label: string; title: string }) {
  const compareRef = useRef<HTMLButtonElement>(null)
  const [seen, setSeen] = useState(false)
  return (
    <Stage onShowAgain={seen ? () => setSeen(false) : undefined}>
      <Button ref={compareRef} variant="outline">
        Vergleichen
      </Button>
      <Callout
        variant="preview"
        label={p.label}
        anchor={compareRef}
        title={p.title}
        active={!seen}
        onDismiss={() => setSeen(true)}
      >
        <CalloutDescription>{GERMAN.description}</CalloutDescription>
        <CalloutActions>
          <a className={buttonVariants({ variant: "link", size: "sm" })} href="#vergleichen">
            {GERMAN.more}
          </a>
          <CalloutClose>{GERMAN.close}</CalloutClose>
        </CalloutActions>
      </Callout>
    </Stage>
  )
}

/* ------------------------------------------------------------------ */

const RUNS = [1284, 1283, 1282, 1281, 1280, 1279, 1278, 1277, 1276, 1275]

function ScrollDemo() {
  const retryRef = useRef<HTMLButtonElement>(null)
  const [seen, setSeen] = useState(false)
  return (
    <Stage onShowAgain={seen ? () => setSeen(false) : undefined}>
      <ScrollArea className="h-48 w-64 rounded-md border">
        <ul className="flex flex-col gap-2 p-3">
          {RUNS.map((run) => (
            <li key={run} className="flex items-center justify-between text-sm">
              Run {run}
              {run === 1282 ? (
                <>
                  <Button ref={retryRef} variant="outline" size="sm">
                    Retry
                  </Button>
                  <Callout
                    anchor={retryRef}
                    title="Retry one run"
                    active={!seen}
                    onDismiss={() => setSeen(true)}
                  >
                    <CalloutDescription>Start a failed run again without a new commit.</CalloutDescription>
                    <CalloutActions>
                      <CalloutClose />
                    </CalloutActions>
                  </Callout>
                </>
              ) : (
                <span className="text-muted-foreground">Passed</span>
              )}
            </li>
          ))}
        </ul>
      </ScrollArea>
    </Stage>
  )
}

const SCROLL_CODE = `const retryRef = useRef<HTMLButtonElement>(null)
const [seen, setSeen] = useState(false)
const runs = [${RUNS.join(", ")}]

<ScrollArea className="h-48 w-64 rounded-md border">
  <ul className="flex flex-col gap-2 p-3">
    {runs.map((run) => (
      <li key={run} className="flex items-center justify-between text-sm">
        Run {run}
        {run === 1282 ? (
          <>
            <Button ref={retryRef} variant="outline" size="sm">Retry</Button>
            <Callout
              anchor={retryRef}
              title="Retry one run"
              active={!seen}
              onDismiss={() => setSeen(true)}
            >
              <CalloutDescription>Start a failed run again without a new commit.</CalloutDescription>
              <CalloutActions>
                <CalloutClose />
              </CalloutActions>
            </Callout>
          </>
        ) : (
          <span className="text-muted-foreground">Passed</span>
        )}
      </li>
    ))}
  </ul>
</ScrollArea>`

/* ------------------------------------------------------------------ */

function DialogDemo() {
  const copyRef = useRef<HTMLButtonElement>(null)
  const [seen, setSeen] = useState(false)
  return (
    <Stage onShowAgain={seen ? () => setSeen(false) : undefined}>
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>Share report</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share report</DialogTitle>
            <DialogDescription>Anyone in your workspace can open the link.</DialogDescription>
          </DialogHeader>
          <Button ref={copyRef} variant="outline" className="w-fit">
            Copy link
          </Button>
          <Callout
            anchor={copyRef}
            title="Links that expire"
            active={!seen}
            onDismiss={() => setSeen(true)}
          >
            <CalloutDescription>A copied link now stops working after 30 days.</CalloutDescription>
            <CalloutActions>
              <CalloutClose />
            </CalloutActions>
          </Callout>
        </DialogContent>
      </Dialog>
    </Stage>
  )
}

const DIALOG_CODE = `const copyRef = useRef<HTMLButtonElement>(null)
const [seen, setSeen] = useState(false)

<Dialog>
  <DialogTrigger render={<Button variant="outline" />}>Share report</DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Share report</DialogTitle>
      <DialogDescription>Anyone in your workspace can open the link.</DialogDescription>
    </DialogHeader>
    <Button ref={copyRef} variant="outline" className="w-fit">
      Copy link
    </Button>
    <Callout
      anchor={copyRef}
      title="Links that expire"
      active={!seen}
      onDismiss={() => setSeen(true)}
    >
      <CalloutDescription>A copied link now stops working after 30 days.</CalloutDescription>
      <CalloutActions>
        <CalloutClose />
      </CalloutActions>
    </Callout>
  </DialogContent>
</Dialog>`

/* ------------------------------------------------------------------ */

export const calloutDoc = defineComponent({
  slug: "callout",
  name: "Callout",
  description: "A popup that points at one control to introduce something new or not launched yet.",
  category: "Overlay",
  tags: [
    "coachmark",
    "teaching popover",
    "spotlight",
    "feature announcement",
    "beta",
    "beacon",
    "what's new",
    "hint",
  ],
  importPath: "@ctrl-k/lapis",
  subpath: "callout",
  imports: ["Callout", "CalloutBeacon", "CalloutDescription", "CalloutActions", "CalloutClose"],
  usage: [
    "A Callout floats over the page and points at a control. A message that sits in the page, such as \"GitHub access expires Friday\", is an [Alert](/components/alert).",
    "Use it only for something new (`feature`) or not launched yet (`experimental`, `alpha`, `beta`, `preview`). To confirm an action, use a [Toast](/components/toast). For content that people open with a click, use a [Popover](/components/popover). For a control's name or shortcut, use a [Tooltip](/components/tooltip).",
    "`Callout` opens by itself and stays until it is dismissed, so keep it for the one thing worth interrupting for. `CalloutBeacon` shows only a small beacon on the control, and a click on it opens the same popup. Use it for everything else. Both take the same props, except that only `Callout` has `priority`.",
    "Only one callout is open on the page. When several could open, the highest `priority` wins, then `feature` before the others, then the first on the page. The rest show a beacon.",
    "Don't use it for a tour. The next callout doesn't open when one is dismissed.",
    "`anchor` is a ref to the control. Write the callout right after the control, so its beacon comes next in the tab order. In a ButtonGroup, put it inside the group, after its button.",
    "While a callout is present, it adds one element without a box after the control. Space the controls with `gap`: `space-x-*` and selectors such as `:last-child` count that element too.",
    "Set `active` while this person hasn't seen it, and remember it in `onDismiss`. That runs when they close it, press Escape or use the control. Lapis doesn't store anything, so save it in your database or in `localStorage`.",
    "Always add a `CalloutClose`. Its text is \"Got it\" unless you pass your own.",
    "Put links in `CalloutActions`, as an `<a>` with `buttonVariants({ variant: \"link\", size: \"sm\" })`, not in the description.",
    "Keep a [Badge](/components/badge) on a feature that isn't launched yet. People dismiss the callout once, and the feature is still in beta after that.",
    "Pass `label` only to translate the word that `variant` shows.",
  ],
  anatomy: [
    {
      name: "Callout",
      description:
        "Opens by itself. Takes `anchor` (required), `title` (required), `active` (required), `onDismiss`, `variant`, `label`, `side`, `align` and `priority`.",
    },
    {
      name: "CalloutBeacon",
      description: "Shows a beacon that opens the same popup. Takes the same props, without `priority`.",
    },
    { name: "CalloutDescription", description: "One or two sentences. They are read out with the title." },
    { name: "CalloutActions", description: "The row for a link and the close button." },
    { name: "CalloutClose", description: "A small Button that dismisses the callout. Takes Button props, except `disabled`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "New feature",
      description: "Opens by itself and points at the button, without moving focus. Using the button dismisses it too.",
      controls: [
        control.select("variant", "Variant", VARIANTS, "feature", {
          description:
            "`feature` is for something launched and new. The others are for something that isn't launched yet. They look the same as each other, apart from the word.",
        }),
        title("Search your logs"),
        description("Find a line in any run by its text or a regular expression."),
        control.select("side", "Side", SIDES, "bottom", {
          description:
            "Preferred side of the control. It changes when there is no room. `inline-start` and `inline-end` follow the text direction.",
        }),
        control.select("align", "Align", ALIGNS, "center", { description: "Alignment along the chosen side." }),
        control.boolean("active", "Active", true, {
          description: "Whether this person hasn't seen it yet. It opens when nothing else is open and its control is in view.",
        }),
      ],
      render: (p) => <FeatureDemo key={String(p.active)} {...p} />,
      code: (p) =>
        [
          "const searchRef = useRef<HTMLButtonElement>(null)",
          `const [seen, setSeen] = useState(${!p.active})`,
          "",
          jsx("", {}, [
            jsx("Button", { ref: expr("searchRef"), variant: "outline" }, [
              `<SearchIcon data-icon="inline-start" />`,
              "Search logs",
            ]),
            jsx(
              "Callout",
              {
                variant: nd(p.variant, "feature"),
                anchor: expr("searchRef"),
                title: p.title,
                side: nd(p.side, "bottom"),
                align: nd(p.align, "center"),
                active: expr("!seen"),
                onDismiss: expr("() => setSeen(true)"),
              },
              [
                jsx("CalloutDescription", {}, p.description),
                jsx("CalloutActions", {}, [LEARN_MORE("#log-search"), "<CalloutClose />"]),
              ]
            ),
          ]),
        ].join("\n"),
    }),
    stageScenario("experimental"),
    stageScenario("alpha"),
    stageScenario("beta"),
    stageScenario("preview"),
    defineScenario({
      id: "beacons",
      name: "Beacons on a toolbar",
      description: "Nothing opens by itself. Opening one beacon closes the popup of another, whose beacon stays.",
      controls: [],
      render: () => <ToolbarDemo />,
      code: () => TOOLBAR_CODE,
    }),
    defineScenario({
      id: "competing",
      name: "Several callouts",
      description: "Two callouts could open. The one with the higher priority does, and the other shows a beacon. Set the priority to 0 and Saved filters opens, as `feature` goes first.",
      controls: [
        control.number("priority", "Priority", 1, {
          min: 0,
          max: 10,
          description: "Set on `Callout`. Which one opens when several could: the highest wins. The default is 0.",
        }),
      ],
      render: (p) => <CompetingDemo key={p.priority} priority={p.priority} />,
      code: (p) => competingCode(p.priority),
    }),
    defineScenario({
      id: "remember-dismissal",
      name: "Remember dismissal",
      description: "Saves the dismissal in `localStorage`, so it doesn't open again after a reload. Use your database instead to remember it on every device.",
      controls: [],
      render: () => <RememberDemo />,
      code: () => REMEMBER_CODE,
    }),
    defineScenario({
      id: "translated",
      name: "Translated",
      description: "A long word in another language. It moves to its own line when it doesn't fit after the title.",
      controls: [
        control.text("label", "Label", "Vorschauversion", {
          description: "The variant's word in another language. Leave it out in English.",
        }),
        title("Protokolle zweier Durchläufe vergleichen"),
      ],
      render: (p) => <TranslatedDemo {...p} />,
      code: (p) =>
        [
          "const compareRef = useRef<HTMLButtonElement>(null)",
          "const [seen, setSeen] = useState(false)",
          "",
          jsx("", {}, [
            jsx("Button", { ref: expr("compareRef"), variant: "outline" }, "Vergleichen"),
            jsx(
              "Callout",
              {
                variant: "preview",
                label: p.label,
                anchor: expr("compareRef"),
                title: p.title,
                active: expr("!seen"),
                onDismiss: expr("() => setSeen(true)"),
              },
              [
                jsx("CalloutDescription", {}, GERMAN.description),
                jsx("CalloutActions", {}, [
                  LEARN_MORE("#vergleichen", GERMAN.more),
                  jsx("CalloutClose", {}, GERMAN.close),
                ]),
              ]
            ),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "scrolling",
      name: "In a scrolling list",
      description: "Scroll the button out of view and the callout hides with it. It comes back with the button and isn't dismissed.",
      controls: [],
      render: () => <ScrollDemo />,
      code: () => SCROLL_CODE,
    }),
    defineScenario({
      id: "in-dialog",
      name: "In a dialog",
      description: "The control is in a dialog, and so is its callout. Escape dismisses the callout first and leaves the dialog open.",
      controls: [],
      render: () => <DialogDemo />,
      code: () => DIALOG_CODE,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "From the control into the open callout, then on to what follows the control. If the control can't take focus, the callout is last on the page, or in its dialog. A beacon comes right after its control." },
      { key: "Enter / Space", action: "On a beacon, opens or closes its popup. On `CalloutClose`, dismisses the callout." },
      {
        key: "Escape",
        action:
          "Dismisses a callout that opened by itself, wherever focus is. One opened from its beacon closes, and the beacon stays. In another popup, a dialog or an open combobox, Escape closes that instead.",
      },
    ],
    aria: [
      "The popup is a non-modal `role=\"dialog\"`, named by its title and described by `CalloutDescription`.",
      "A callout that opens by itself doesn't move focus. Screen readers read the word, the title and the description, but not the actions. Say what people need to know in the description.",
      "A popup opened from a beacon takes focus. Focus goes back to the beacon when it closes, or to the control once it is dismissed.",
      "A beacon is a button named after the word and the title, for example \"New: CSV export\", with `aria-expanded`. It isn't announced when it appears.",
      "In a dialog, Escape dismisses the callout and leaves the dialog open. Press it again to close the dialog.",
    ],
    notes: [
      "WCAG 4.1.3 Status Messages: a callout that opens by itself is announced politely, after what the screen reader is already saying.",
      "WCAG 2.2.1 Timing Adjustable: a callout has no time limit. It stays until the person dismisses it or uses the control.",
      "WCAG 2.4.3 Focus Order: write the callout right after its control. Anywhere else, its beacon comes at the wrong place in the tab order.",
      "WCAG 2.5.8 Target Size: a beacon is 16px with a 24px target. It sits mostly outside the control, so the control keeps its own clicks.",
      "WCAG 1.4.1 Use of Color: the word is always visible, so the state of a feature isn't shown by the look alone.",
      "WCAG 2.3.3 Animation from Interactions: with reduced motion, callouts only fade and beacons don't pulse.",
    ],
  },
})
