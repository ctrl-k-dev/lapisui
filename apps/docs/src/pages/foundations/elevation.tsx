import { CheckIcon, LayersIcon, XIcon } from "lucide-react"
import type { CSSProperties, ReactNode } from "react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@ctrl-k/lapis-react/components/dialog"
import { Input } from "@ctrl-k/lapis-react/components/input"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@ctrl-k/lapis-react/components/popover"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { toast } from "@ctrl-k/lapis-react/components/toast"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { flatTokens } from "@/lib/tokens"

type Theme = "light" | "dark"

const LEVELS = [
  {
    level: 0,
    name: "flat",
    use: "Page canvas, bands, table rows, inline Command",
    components: "Sidebar, Table, Tabs",
  },
  {
    level: 1,
    name: "raised",
    use: "Content that sits on the page",
    components: "Card",
  },
  {
    level: 2,
    name: "floating",
    use: "Transient surfaces anchored to a trigger",
    components: "Popover, DropdownMenu, Select, Combobox, Tooltip",
  },
  {
    level: 3,
    name: "overlay",
    use: "Modal surfaces over a scrim",
    components: "Dialog, AlertDialog, Sheet, CommandDialog",
  },
  {
    level: 4,
    name: "toast",
    use: "Notifications over everything, no scrim",
    components: "Toast",
  },
] as const

type LevelName = (typeof LEVELS)[number]["name"]

/** Static class names so Tailwind can see them. */
const SHADOW_CLASS: Record<LevelName, string> = {
  flat: "shadow-(--shadow-flat)",
  raised: "shadow-(--shadow-raised)",
  floating: "shadow-(--shadow-floating)",
  overlay: "shadow-(--shadow-overlay)",
  toast: "shadow-(--shadow-toast)",
}

const LAYERS = [
  { name: "base", use: "Normal document flow" },
  { name: "raised", use: "An element lifted over its siblings (a focused button in a group)" },
  { name: "dropdown", use: "Custom in-flow menus that are not portalled" },
  { name: "sticky", use: "Sticky headers, toolbars and table heads" },
  { name: "overlay", use: "Custom scrims and full-page loaders" },
  { name: "modal", use: "Custom modal surfaces" },
  { name: "popover", use: "Custom popups that must sit above modals" },
  { name: "toast", use: "Custom notifications" },
] as const

function shadow(theme: Theme, name: LevelName) {
  return String(flatTokens[`semantic.${theme}.shadow.${name}`])
}

/**
 * Re-declares every semantic variable for one theme on a wrapper, so a light and
 * a dark specimen can sit side by side whatever the page theme is.
 */
function themeVars(theme: Theme): CSSProperties {
  const prefix = `semantic.${theme}.`
  const vars: Record<string, string> = { colorScheme: theme }
  for (const [key, value] of Object.entries(flatTokens)) {
    if (key.startsWith(prefix)) vars[`--${key.slice(prefix.length).replaceAll(".", "-")}`] = String(value)
  }
  return vars as CSSProperties
}

const THEME_VARS: Record<Theme, CSSProperties> = { light: themeVars("light"), dark: themeVars("dark") }

function ThemeScope({ theme, className, children }: { theme: Theme; className?: string; children: ReactNode }) {
  return (
    <div
      data-theme-scope={theme}
      className={cn(theme === "dark" && "dark", "bg-background text-foreground", className)}
      style={THEME_VARS[theme]}
    >
      {children}
    </div>
  )
}

function LevelSpecimen({ level, name, use, components }: (typeof LEVELS)[number]) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h3 className="flex flex-wrap items-center gap-2">
            <span>{name}</span>
            <Badge variant="outline">elevation.{level}</Badge>
          </h3>
        </CardTitle>
        <CardDescription>
          {use}. <span className="text-foreground">{components}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {(["light", "dark"] as const).map((theme) => (
          <ThemeScope key={theme} theme={theme} className="flex flex-col gap-3 rounded-lg p-4 ring-1 ring-foreground/10">
            <div
              className={cn(
                "flex h-16 items-center justify-center rounded-lg bg-popover text-sm font-medium text-popover-foreground ring-1 ring-foreground/10",
                SHADOW_CLASS[name]
              )}
            >
              {theme === "light" ? "Light" : "Dark"}
            </div>
            <code className="font-mono text-xs break-all text-muted-foreground">{shadow(theme, name)}</code>
          </ThemeScope>
        ))}
      </CardContent>
    </Card>
  )
}

/** Static picture of the stack, back to front, each surface at its own level. */
function LayerStack() {
  const rows = [
    { label: "Page", detail: "flat · background", className: "bg-background" },
    { label: "Card", detail: "raised · shadow-raised", className: "bg-card shadow-(--shadow-raised)" },
    { label: "Popover, menu, tooltip", detail: "floating · shadow-floating", className: "bg-popover shadow-(--shadow-floating)" },
    { label: "Dialog, sheet", detail: "overlay · shadow-overlay", className: "bg-popover shadow-(--shadow-overlay)" },
    { label: "Toast", detail: "toast · shadow-toast", className: "bg-popover shadow-(--shadow-toast)" },
  ]
  return (
    <ol aria-label="Layers, back to front" className="flex flex-col gap-0 rounded-xl bg-muted/50 p-4 pb-6 ring-1 ring-foreground/10">
      {rows.map((row, index) => (
        <li
          key={row.label}
          className={cn(
            "relative flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-lg px-3 py-2.5 text-sm ring-1 ring-foreground/10",
            index > 0 && "-mt-1",
            row.className
          )}
          style={{ marginInlineStart: `${index * 0.75}rem`, marginInlineEnd: `${(rows.length - 1 - index) * 0.75}rem` }}
        >
          <span className="font-medium">{row.label}</span>
          <span className="font-mono text-xs text-muted-foreground">{row.detail}</span>
        </li>
      ))}
    </ol>
  )
}

function StackDemo() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3>Try the stack</h3>
        </CardTitle>
        <CardDescription>
          This card is raised. Open the popover (floating), the dialog (overlay) with a popover
          and a toast inside it, or send a toast from here.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>Open popover</PopoverTrigger>
          <PopoverContent>
            <PopoverHeader>
              <PopoverTitle>Floating</PopoverTitle>
              <PopoverDescription>
                One level above the card. The ring draws the edge; the shadow adds depth.
              </PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
        <Dialog>
          <DialogTrigger render={<Button />}>Open dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Overlay</DialogTitle>
              <DialogDescription>
                A scrim dims the page, so the dialog needs less shadow than its level suggests.
                Popovers opened here still float above it.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2">
              <Popover>
                <PopoverTrigger render={<Button variant="outline" />}>Popover in dialog</PopoverTrigger>
                <PopoverContent>
                  <PopoverHeader>
                    <PopoverTitle>Still floating</PopoverTitle>
                    <PopoverDescription>
                      Popups sit on the popover layer, above the modal layer.
                    </PopoverDescription>
                  </PopoverHeader>
                </PopoverContent>
              </Popover>
              <Button
                variant="outline"
                data-testid="dialog-toast"
                onClick={() =>
                  toast.add({ title: "Saved", description: "The toast layer sits above the dialog scrim.", type: "success" })
                }
              >
                Toast from dialog
              </Button>
            </div>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Button
          variant="outline"
          onClick={() => toast.add({ title: "Saved", description: "Toasts sit at the top level.", type: "success" })}
        >
          Send toast
        </Button>
      </CardContent>
    </Card>
  )
}

function DoDont({ kind, title, children }: { kind: "do" | "dont"; title: string; children: ReactNode }) {
  const Icon = kind === "do" ? CheckIcon : XIcon
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-36 items-center justify-center rounded-xl bg-muted/50 p-4 ring-1 ring-foreground/10">
        {children}
      </div>
      <figcaption className="flex items-start gap-2 text-sm">
        <Badge variant={kind === "do" ? "secondary" : "destructive"} className="shrink-0">
          <Icon aria-hidden="true" data-icon="inline-start" />
          {kind === "do" ? "Do" : "Don't"}
        </Badge>
        <span className="text-muted-foreground">{title}</span>
      </figcaption>
    </figure>
  )
}

function DosAndDonts() {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <DoDont kind="do" title="In dark mode, let the ring and the lighter surface carry separation.">
        <ThemeScope theme="dark" className="w-full rounded-lg p-4">
          <div className="rounded-lg bg-card p-3 text-sm text-card-foreground shadow-(--shadow-raised) ring-1 ring-foreground/10">
            Ring, highlight, shadow
          </div>
        </ThemeScope>
      </DoDont>
      <DoDont kind="dont" title="Rely on a dark-mode shadow alone: it disappears against the page.">
        <ThemeScope theme="dark" className="w-full rounded-lg p-4">
          <div className="rounded-lg bg-background p-3 text-sm shadow-lg">Shadow only</div>
        </ThemeScope>
      </DoDont>
      <DoDont kind="do" title="Give inputs and controls a 3:1 border (WCAG 1.4.11).">
        <Input aria-label="Email, bordered example" defaultValue="name@example.com" className="max-w-56" />
      </DoDont>
      <DoDont kind="dont" title="Draw an interactive boundary with a shadow and no border.">
        <div
          aria-hidden="true"
          className="flex h-8 w-full max-w-56 items-center rounded-lg bg-background px-2.5 text-sm text-muted-foreground shadow-(--shadow-floating)"
        >
          name@example.com
        </div>
      </DoDont>
      <DoDont kind="do" title="Step up one level at a time: a card, then a popover from it.">
        <div className="flex w-full max-w-60 flex-col gap-2 rounded-xl bg-card p-3 text-sm shadow-(--shadow-raised) ring-1 ring-foreground/10">
          <span>Card</span>
          <div className="ml-6 rounded-lg bg-popover p-2 shadow-(--shadow-floating) ring-1 ring-foreground/10">
            Popover
          </div>
        </div>
      </DoDont>
      <DoDont kind="dont" title="Nest shadowed surfaces inside each other. The shadows muddy together.">
        <div className="w-full max-w-60 rounded-xl bg-card p-2 text-sm shadow-(--shadow-floating) ring-1 ring-foreground/10">
          Card
          <div className="mt-2 rounded-xl bg-card p-2 shadow-(--shadow-floating) ring-1 ring-foreground/10">
            Card
            <div className="mt-2 rounded-xl bg-card p-2 shadow-(--shadow-floating) ring-1 ring-foreground/10">
              Card
            </div>
          </div>
        </div>
      </DoDont>
    </div>
  )
}

const USAGE = `/* Utilities (from @theme inline in globals.css) */
<div className="rounded-xl bg-card shadow-raised ring-1 ring-foreground/10" />
<div className="rounded-lg bg-popover shadow-floating ring-1 ring-foreground/10" />

/* Overriding a Lapis component's shadow: use the variable form, which cn()
   recognises as a box-shadow and merges correctly. */
<Card className="shadow-(--shadow-floating)" />
<Card className="shadow-none" />

/* Hover lift: change the shadow, not the position. */
<Card className="transition-shadow duration-(--lapis-duration-fast) hover:shadow-(--shadow-floating)" />

/* App-level stacking */
<header className="sticky top-0 z-sticky" />`

const OVERRIDE = `:root {
  --shadow-floating: 0 6px 16px -4px oklch(0.3 0.05 264 / 0.18);
}
.dark {
  --shadow-floating: inset 0 1px 0 oklch(1 0 0 / 0.08), 0 6px 16px -4px oklch(0 0 0 / 0.3);
}`

export function ElevationPage() {
  const meta = pageMeta("/foundations/elevation")
  useDocumentTitle("Elevation", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Elevation"
        description="Five levels describe how far a surface sits above the page. Shadows show depth in light mode; in dark mode a 1px top highlight and the surface ring do most of the work."
      />

      <DocSection
        id="layer-model"
        title="Layer model"
        description="Each kind of surface has one level. A surface opened from another sits one or more levels above it."
      >
        <LayerStack />
        <StackDemo />
      </DocSection>

      <DocSection
        id="levels"
        title="Levels"
        description="Every level in both themes. Dark shadows use lower alpha (black on near-black reads as smudge) and add an inset 1px highlight that grows with the level."
      >
        <ul className="flex flex-col gap-4">
          {LEVELS.map((level) => (
            <li key={level.name}>
              <LevelSpecimen {...level} />
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="tokens"
        title="Tokens"
        description={
          <>
            Primitives live in <InlineCode>tokens/primitive/elevation.json</InlineCode>; the semantic{" "}
            <InlineCode>shadow.*</InlineCode> and <InlineCode>elevation-border.*</InlineCode> roles
            switch with the theme.
          </>
        }
      >
        <Table>
          <TableCaption className="sr-only">Elevation tokens</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Level</TableHead>
              <TableHead scope="col">Utility</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                CSS variables
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {LEVELS.map(({ level, name }) => (
              <TableRow key={name}>
                <TableCell className="font-mono text-xs">
                  {level} · {name}
                </TableCell>
                <TableCell className="font-mono text-xs">shadow-{name}</TableCell>
                <TableCell className="hidden font-mono text-xs sm:table-cell">
                  --shadow-{name}, --elevation-border-{name}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <CodeBlock code={USAGE} label="Elevation usage" />
        <CodeBlock code={OVERRIDE} lang="css" label="Overriding a level" />
      </DocSection>

      <DocSection
        id="layers"
        title="Z-index layers"
        description={
          <>
            A z-index scale, exported as <InlineCode>--layer-*</InlineCode> and as{" "}
            <InlineCode>z-*</InlineCode> utilities. Lapis overlays use it: Dialog, AlertDialog and
            Sheet sit on <InlineCode>modal</InlineCode>, menus, popovers, selects and tooltips on{" "}
            <InlineCode>popover</InlineCode>, and the toast viewport on <InlineCode>toast</InlineCode>,
            so a toast sent from inside a dialog shows above its scrim.
          </>
        }
      >
        <Table>
          <TableCaption className="sr-only">Z-index layer tokens</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Utility</TableHead>
              <TableHead scope="col">Value</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                CSS variable
              </TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                Use
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {LAYERS.map(({ name, use }) => (
              <TableRow key={name}>
                <TableCell className="font-mono text-xs">z-{name}</TableCell>
                <TableCell className="font-mono text-xs">{String(flatTokens[`layer.${name}`])}</TableCell>
                <TableCell className="hidden font-mono text-xs sm:table-cell">--layer-{name}</TableCell>
                <TableCell className="hidden whitespace-normal sm:table-cell">{use}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Alert>
          <LayersIcon aria-hidden="true" />
          <AlertTitle>Don&apos;t set z-index on Lapis overlays</AlertTitle>
          <AlertDescription>
            Dialog, Popover and Toast already carry their layer. Use the layers for your own sticky
            headers and custom overlays, and keep those below <InlineCode>modal</InlineCode> unless
            they must cover dialogs.
          </AlertDescription>
        </Alert>
      </DocSection>

      <DocSection id="guidance" title="Guidance">
        <BulletList>
          <li>
            Pick the level from the surface's role, not from how important it looks. A card is
            always <InlineCode>raised</InlineCode>; a menu is always <InlineCode>floating</InlineCode>.
          </li>
          <li>
            In dark mode, surfaces separate by their lighter fill, the ring and the top highlight.
            Every Lapis surface keeps <InlineCode>ring-1 ring-foreground/10</InlineCode> for this
            reason.
          </li>
          <li>
            Never use a shadow as the only boundary of an interactive element. Inputs, buttons and
            toggles need a border or fill with 3:1 contrast against what surrounds them (WCAG
            1.4.11). Shadows are decoration.
          </li>
          <li>
            Don't stack more than three levels on screen at once (page, a surface, one thing above
            it). Inside a raised card, group with borders or <InlineCode>bg-muted</InlineCode>, not
            another shadow.
          </li>
          <li>
            When elevation changes (hover lift, drag), transition{" "}
            <InlineCode>box-shadow</InlineCode> with <InlineCode>duration-fast</InlineCode>. Shadow
            changes are not motion, so they can stay under reduced motion; skip any accompanying
            translate.
          </li>
        </BulletList>
      </DocSection>

      <DocSection id="do-dont" title="Do and don't">
        <DosAndDonts />
      </DocSection>
    </DocPage>
  )
}
