import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@ctrl-k/lapis-react/components/card"
import { Skeleton } from "@ctrl-k/lapis-react/components/skeleton"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"

import { control, defineComponent, defineScenario, expr, indent, jsx } from "../define"

const LINE_WIDTHS = ["w-full", "w-5/6", "w-4/6", "w-3/6", "w-2/6"] as const

function lineWidth(index: number) {
  return LINE_WIDTHS[index % LINE_WIDTHS.length]
}

export const skeletonDoc = defineComponent({
  slug: "skeleton",
  name: "Skeleton",
  description: "A pulsing placeholder that previews the shape of content while it loads.",
  category: "Feedback",
  tags: ["loading", "placeholder", "shimmer", "loader", "content loading"],
  importPath: "@ctrl-k/lapis",
  subpath: "skeleton",
  imports: ["Skeleton"],
  usage: [
    "Use while content with a known layout loads, so the page doesn't jump when it arrives.",
    "Mirror the real layout: match sizes with `size-*`, `h-*` and `w-*`, and use `rounded-full` for avatars.",
    "Don't build custom `animate-pulse` divs; compose `Skeleton` instead.",
    "For actions in progress (saving, submitting) use Spinner; for measurable work use Progress.",
    "Keep real structure that is already known: card chrome, table headers, labels. Only replace the data with skeletons.",
    "Make the last line of a paragraph shorter (`w-2/3`) so the block reads as text.",
  ],
  anatomy: [
    { name: "Skeleton", description: "A `<div>` with `animate-pulse`, `rounded-md` and `bg-muted`. Size and shape it with `className`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Skeleton",
      description: "A profile-card placeholder: avatar circle plus text lines.",
      controls: [
        control.range("lines", "Lines", 2, {
          min: 1,
          max: 5,
          description: "Number of text-line skeletons. Each line is a `Skeleton` with a height and width.",
          propType: "—",
        }),
        control.boolean("avatar", "Avatar", true, {
          description: "Shows a circular avatar placeholder (`rounded-full`).",
          propType: "—",
        }),
        control.select("avatarSize", "Avatar size", ["size-8", "size-10", "size-12"] as const, "size-12", {
          description: "Not a prop: size class on the avatar placeholder. Match the real Avatar.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-sm items-center gap-4" aria-busy="true">
          {p.avatar && (
            <Skeleton
              className={cn(
                "shrink-0 rounded-full",
                p.avatarSize === "size-8" && "size-8",
                p.avatarSize === "size-10" && "size-10",
                p.avatarSize === "size-12" && "size-12"
              )}
            />
          )}
          <div className="flex flex-1 flex-col gap-2">
            {Array.from({ length: p.lines }, (_, i) => (
              <Skeleton
                key={i}
                className={cn(
                  "h-4",
                  i % 5 === 0 && "w-full",
                  i % 5 === 1 && "w-5/6",
                  i % 5 === 2 && "w-4/6",
                  i % 5 === 3 && "w-3/6",
                  i % 5 === 4 && "w-2/6"
                )}
              />
            ))}
          </div>
        </div>
      ),
      code: (p) =>
        jsx("div", { className: "flex w-full max-w-sm items-center gap-4", "aria-busy": "true" }, [
          p.avatar ? jsx("Skeleton", { className: `${p.avatarSize} shrink-0 rounded-full` }) : null,
          jsx(
            "div",
            { className: "flex flex-1 flex-col gap-2" },
            Array.from({ length: p.lines }, (_, i) => jsx("Skeleton", { className: `h-4 ${lineWidth(i)}` }))
          ),
        ]),
    }),
    defineScenario({
      id: "text",
      name: "Text block",
      description: "Lines of a paragraph, with a heading bar and a shorter last line.",
      controls: [
        control.range("lines", "Lines", 4, {
          min: 2,
          max: 8,
          description: "Not a prop: number of body lines.",
          propType: "—",
        }),
        control.select("lineHeight", "Line height", ["h-3", "h-4", "h-5"] as const, "h-4", {
          description: "Not a prop: height class on each line. Match the line height of the text being loaded.",
          propType: "—",
        }),
        control.boolean("heading", "Heading", true, {
          description: "Not a prop: a taller, narrower bar above the lines.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-md flex-col gap-2" aria-busy="true">
          {p.heading && <Skeleton className="mb-2 h-6 w-1/2" />}
          {Array.from({ length: p.lines }, (_, i) => (
            <Skeleton
              key={i}
              className={cn(
                p.lineHeight === "h-3" && "h-3",
                p.lineHeight === "h-4" && "h-4",
                p.lineHeight === "h-5" && "h-5",
                i === p.lines - 1 ? "w-2/3" : "w-full"
              )}
            />
          ))}
        </div>
      ),
      code: (p) =>
        jsx("div", { className: "flex w-full max-w-md flex-col gap-2", "aria-busy": "true" }, [
          p.heading ? jsx("Skeleton", { className: "mb-2 h-6 w-1/2" }) : null,
          ...Array.from({ length: p.lines }, (_, i) =>
            jsx("Skeleton", { className: `${p.lineHeight} ${i === p.lines - 1 ? "w-2/3" : "w-full"}` })
          ),
        ]),
    }),
    defineScenario({
      id: "card",
      name: "Card",
      description: "A Card whose media, title, text and action are all placeholders.",
      controls: [
        control.boolean("media", "Media", true, {
          description: "Not a prop: a 16:9 image placeholder at the top of the card.",
          propType: "—",
        }),
        control.boolean("footer", "Footer", true, {
          description: "Not a prop: a button-shaped placeholder in `CardFooter`.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Card className="w-full max-w-xs" aria-busy="true">
          {p.media && <Skeleton className="mx-4 aspect-video rounded-lg" />}
          <CardHeader>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </CardContent>
          {p.footer && (
            <CardFooter>
              <Skeleton className="h-8 w-24 rounded-lg" />
            </CardFooter>
          )}
        </Card>
      ),
      code: (p) =>
        jsx("Card", { className: "w-full max-w-xs", "aria-busy": "true" }, [
          p.media ? jsx("Skeleton", { className: "mx-4 aspect-video rounded-lg" }) : null,
          jsx("CardHeader", {}, [
            jsx("Skeleton", { className: "h-5 w-2/3" }),
            jsx("Skeleton", { className: "h-4 w-1/2" }),
          ]),
          jsx("CardContent", { className: "flex flex-col gap-2" }, [
            jsx("Skeleton", { className: "h-4 w-full" }),
            jsx("Skeleton", { className: "h-4 w-5/6" }),
          ]),
          p.footer ? jsx("CardFooter", {}, jsx("Skeleton", { className: "h-8 w-24 rounded-lg" })) : null,
        ]),
    }),
    defineScenario({
      id: "table",
      name: "Table",
      description: "Real column headers with placeholder cells while rows load.",
      controls: [
        control.range("rows", "Rows", 4, {
          min: 2,
          max: 8,
          description: "Not a prop: number of placeholder rows.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Table className="w-full max-w-lg" aria-label="Invoices" aria-busy="true">
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: p.rows }, (_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Skeleton className="h-4 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-14 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ml-auto h-4 w-20" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ),
      code: (p) =>
        jsx("Table", { className: "w-full max-w-lg", "aria-label": "Invoices", "aria-busy": "true" }, [
          jsx("TableHeader", {}, [
            jsx("TableRow", {}, [
              jsx("TableHead", {}, "Invoice"),
              jsx("TableHead", {}, "Status"),
              jsx("TableHead", { className: "text-right" }, "Amount"),
            ]),
          ]),
          jsx("TableBody", {}, [
            `{Array.from({ length: ${p.rows} }, (_, i) => (`,
            indent(
              jsx("TableRow", { key: expr("i") }, [
                jsx("TableCell", {}, jsx("Skeleton", { className: "h-4 w-16" })),
                jsx("TableCell", {}, jsx("Skeleton", { className: "h-5 w-14 rounded-full" })),
                jsx("TableCell", {}, jsx("Skeleton", { className: "ml-auto h-4 w-20" })),
              ])
            ),
            "))}",
          ]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "Renders a plain `<div>` with no role, so screen readers skip it (there's no text to read).",
      "Set `aria-busy=\"true\"` on the container that is loading, and remove it once content arrives.",
      "Announce completion or loading state with a live region or visually hidden text if the wait is long, since the skeleton itself is silent.",
    ],
    notes: [
      "WCAG 2.3.3 Animation from Interactions: the pulse uses `animate-pulse`. Respect `prefers-reduced-motion` (e.g. `motion-reduce:animate-none`) for users who disable animation.",
      "WCAG 2.2.2 Pause, Stop, Hide: pulsing that lasts more than 5 seconds counts as moving content. Replace long-running skeletons with a message or a Spinner plus status text.",
      "WCAG 4.1.3 Status Messages: a skeleton conveys nothing to screen-reader users. Pair it with `aria-busy` on the region and a polite announcement when loading takes noticeable time.",
      "WCAG 1.4.11 Non-text Contrast doesn't apply because skeletons are decorative, but keep `bg-muted` distinguishable from the surface so sighted users read it as loading.",
    ],
  },
})
