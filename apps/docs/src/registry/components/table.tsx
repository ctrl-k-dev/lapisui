import { useState } from "react"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

const INVOICES = [
  { invoice: "INV001", status: "Paid", method: "Credit card", amount: "$250.00" },
  { invoice: "INV002", status: "Pending", method: "PayPal", amount: "$150.00" },
  { invoice: "INV003", status: "Unpaid", method: "Bank transfer", amount: "$350.00" },
  { invoice: "INV004", status: "Paid", method: "Credit card", amount: "$450.00" },
] as const

const DEPLOYS = [
  { service: "api-gateway", status: "Live", branch: "main", duration: "1m 42s" },
  { service: "billing", status: "Building", branch: "feat/invoices", duration: "0m 58s" },
  { service: "search", status: "Failed", branch: "main", duration: "3m 05s" },
  { service: "web", status: "Queued", branch: "fix/header", duration: "—" },
] as const

type BadgeVariant = "default" | "secondary" | "outline" | "destructive"

function badgeVariant(status: (typeof DEPLOYS)[number]["status"], outline: boolean): BadgeVariant {
  if (status === "Live") return "default"
  if (status === "Failed") return "destructive"
  return outline ? "outline" : "secondary"
}

const MEMBERS = [
  { name: "Ada Lovelace", email: "ada@example.com", role: "Owner" },
  { name: "Grace Hopper", email: "grace@example.com", role: "Admin" },
  { name: "Alan Turing", email: "alan@example.com", role: "Member" },
  { name: "Katherine Johnson", email: "katherine@example.com", role: "Member" },
  { name: "Linus Torvalds", email: "linus@example.com", role: "Viewer" },
  { name: "Margaret Hamilton", email: "margaret@example.com", role: "Viewer" },
] as const

function SelectableTable({ initial }: { initial: number }) {
  const [selected, setSelected] = useState<string[]>(() => INVOICES.slice(0, initial).map((r) => r.invoice))
  const allSelected = selected.length === INVOICES.length
  return (
    <Table className="w-full max-w-lg">
      <TableCaption>
        {selected.length} of {INVOICES.length} invoices selected.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8">
            <Checkbox
              aria-label="Select all invoices"
              checked={allSelected}
              indeterminate={selected.length > 0 && !allSelected}
              onCheckedChange={(checked) => setSelected(checked ? INVOICES.map((i) => i.invoice) : [])}
            />
          </TableHead>
          <TableHead>Invoice</TableHead>
          <TableHead>Method</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {INVOICES.map((invoice) => {
          const isSelected = selected.includes(invoice.invoice)
          return (
            <TableRow key={invoice.invoice} data-state={isSelected ? "selected" : undefined}>
              <TableCell>
                <Checkbox
                  aria-label={`Select ${invoice.invoice}`}
                  checked={isSelected}
                  onCheckedChange={(checked) =>
                    setSelected((prev) =>
                      checked ? [...prev, invoice.invoice] : prev.filter((id) => id !== invoice.invoice)
                    )
                  }
                />
              </TableCell>
              <TableCell className="font-medium">{invoice.invoice}</TableCell>
              <TableCell>{invoice.method}</TableCell>
              <TableCell className="text-right">{invoice.amount}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

export const tableDoc = defineComponent({
  slug: "table",
  name: "Table",
  description: "Styled HTML table parts for displaying rows of structured data.",
  category: "Data display",
  tags: ["data", "grid", "rows", "columns", "list", "invoice", "tabular"],
  importPath: "@ctrl-k/lapis",
  subpath: "table",
  imports: [
    "Table",
    "TableBody",
    "TableCaption",
    "TableCell",
    "TableFooter",
    "TableHead",
    "TableHeader",
    "TableRow",
  ],
  usage: [
    "Use for tabular data that users compare across rows and columns. Use a list or cards for a single dimension.",
    "These are thin wrappers over native table elements. For sorting, filtering or pagination, drive them with a library such as TanStack Table.",
    "Right-align numeric columns (`className=\"text-right\"` on both `TableHead` and `TableCell`) so figures line up.",
    "Wide tables scroll horizontally inside their container instead of breaking the layout. While a table overflows, its container can be focused and scrolled with the arrow keys. Name it with a `TableCaption`, or `scrollLabel` if there is none.",
    "Add a `TableCaption` that says what the table contains; it doubles as its accessible name.",
    "Show status with a `Badge` in its own column rather than coloured text, and keep the status word visible.",
    "For row selection, put a `Checkbox` with an `aria-label` in the first cell, a select-all checkbox (with `indeterminate`) in the header, and set `data-state=\"selected\"` on selected rows.",
    "Adjust density with `className` on `TableHead` (`h-8`) and `TableCell` (`py-1`). Keep cells at least 24px tall so checkboxes and links stay usable.",
  ],
  anatomy: [
    { name: "Table", description: "Scroll container plus the `<table>` element. `className` and other props go to the `<table>`; `scrollLabel` names the scroll region." },
    { name: "TableHeader / TableBody / TableFooter", description: "`<thead>`, `<tbody>` and `<tfoot>` sections." },
    { name: "TableRow", description: "`<tr>`. Set `data-state=\"selected\"` to highlight a row." },
    { name: "TableHead", description: "`<th>` header cell." },
    { name: "TableCell", description: "`<td>` data cell." },
    { name: "TableCaption", description: "`<caption>`, rendered below the table." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Table",
      description: "A small invoice table with a caption and a totals footer.",
      controls: [
        control.boolean("caption", "Caption", true, {
          description: "Renders a `TableCaption` describing the table.",
          propType: "—",
        }),
        control.boolean("footer", "Footer", true, {
          description: "Renders a `TableFooter` row with the total.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Table className="w-full max-w-lg">
          {p.caption && <TableCaption>A list of your recent invoices.</TableCaption>}
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Invoice</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {INVOICES.map((row) => (
              <TableRow key={row.invoice}>
                <TableCell className="font-medium">{row.invoice}</TableCell>
                <TableCell>{row.status}</TableCell>
                <TableCell>{row.method}</TableCell>
                <TableCell className="text-right">{row.amount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          {p.footer && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Total</TableCell>
                <TableCell className="text-right">$1,200.00</TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      ),
      code: (p) =>
        [
          "const invoices = [",
          ...INVOICES.map(
            (r) =>
              `  { invoice: "${r.invoice}", status: "${r.status}", method: "${r.method}", amount: "${r.amount}" },`
          ),
          "]",
          "",
          jsx("Table", { className: "w-full max-w-lg" }, [
          p.caption ? jsx("TableCaption", {}, "A list of your recent invoices.") : null,
          jsx("TableHeader", {}, [
            jsx("TableRow", {}, [
              jsx("TableHead", { className: "w-24" }, "Invoice"),
              jsx("TableHead", {}, "Status"),
              jsx("TableHead", {}, "Method"),
              jsx("TableHead", { className: "text-right" }, "Amount"),
            ]),
          ]),
          jsx("TableBody", {}, [
            "{invoices.map((invoice) => (",
            "  " +
              jsx("TableRow", { key: expr("invoice.invoice") }, [
                jsx("TableCell", { className: "font-medium" }, "{invoice.invoice}"),
                jsx("TableCell", {}, "{invoice.status}"),
                jsx("TableCell", {}, "{invoice.method}"),
                jsx("TableCell", { className: "text-right" }, "{invoice.amount}"),
              ])
                .split("\n")
                .join("\n  "),
            "))}",
          ]),
          p.footer
            ? jsx("TableFooter", {}, [
                jsx("TableRow", {}, [
                  jsx("TableCell", { colSpan: 3 }, "Total"),
                  jsx("TableCell", { className: "text-right" }, "$1,200.00"),
                ]),
              ])
            : null,
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "status-badges",
      name: "With status badges",
      description: "A status column rendered as Badges, so state reads at a glance.",
      controls: [
        control.boolean("outline", "Outline badges", false, {
          description: "Not a prop: uses `variant=\"outline\"` for neutral states instead of `secondary`.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Table className="w-full max-w-lg">
          <TableCaption>Deployments in the last 24 hours.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Service</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead className="text-right">Duration</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {DEPLOYS.map((row) => (
              <TableRow key={row.service}>
                <TableCell className="font-medium">{row.service}</TableCell>
                <TableCell>
                  <Badge variant={badgeVariant(row.status, p.outline)}>{row.status}</Badge>
                </TableCell>
                <TableCell>{row.branch}</TableCell>
                <TableCell className="text-right">{row.duration}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ),
      code: (p) =>
        jsx("Table", { className: "w-full max-w-lg" }, [
          jsx("TableCaption", {}, "Deployments in the last 24 hours."),
          jsx("TableHeader", {}, [
            jsx("TableRow", {}, [
              jsx("TableHead", {}, "Service"),
              jsx("TableHead", {}, "Status"),
              jsx("TableHead", {}, "Branch"),
              jsx("TableHead", { className: "text-right" }, "Duration"),
            ]),
          ]),
          jsx(
            "TableBody",
            {},
            DEPLOYS.map((row) =>
              jsx("TableRow", {}, [
                jsx("TableCell", { className: "font-medium" }, row.service),
                jsx("TableCell", {}, jsx("Badge", { variant: nd(badgeVariant(row.status, p.outline), "default") }, row.status)),
                jsx("TableCell", {}, row.branch),
                jsx("TableCell", { className: "text-right" }, row.duration),
              ])
            )
          ),
        ]),
    }),
    defineScenario({
      id: "selectable",
      name: "Selectable rows",
      description: "A Checkbox per row plus a select-all checkbox. Selected rows get `data-state=\"selected\"`.",
      controls: [
        control.range("initial", "Initially selected", 1, {
          min: 0,
          max: 4,
          description: "Not a prop: how many rows start selected.",
          propType: "—",
        }),
      ],
      render: (p) => <SelectableTable key={p.initial} initial={p.initial} />,
      code: (p) =>
        [
          `const [selected, setSelected] = React.useState<string[]>(${JSON.stringify(INVOICES.slice(0, p.initial).map((r) => r.invoice))})`,
          "const allSelected = selected.length === invoices.length",
          "",
          jsx("Table", { className: "w-full max-w-lg" }, [
            jsx("TableCaption", {}, "{selected.length} of {invoices.length} invoices selected."),
            jsx("TableHeader", {}, [
              jsx("TableRow", {}, [
                jsx(
                  "TableHead",
                  { className: "w-8" },
                  jsx("Checkbox", {
                    "aria-label": "Select all invoices",
                    checked: expr("allSelected"),
                    indeterminate: expr("selected.length > 0 && !allSelected"),
                    onCheckedChange: expr("(checked) => setSelected(checked ? invoices.map((i) => i.invoice) : [])"),
                  })
                ),
                jsx("TableHead", {}, "Invoice"),
                jsx("TableHead", {}, "Method"),
                jsx("TableHead", { className: "text-right" }, "Amount"),
              ]),
            ]),
            jsx("TableBody", {}, [
              "{invoices.map((invoice) => {",
              "  const isSelected = selected.includes(invoice.invoice)",
              "  return (",
              indent(
                jsx(
                  "TableRow",
                  { key: expr("invoice.invoice"), "data-state": expr(`isSelected ? "selected" : undefined`) },
                  [
                    jsx(
                      "TableCell",
                      {},
                      jsx("Checkbox", {
                        "aria-label": expr("`Select ${invoice.invoice}`"),
                        checked: expr("isSelected"),
                        onCheckedChange: expr(
                          "(checked) =>\n  setSelected((prev) =>\n    checked ? [...prev, invoice.invoice] : prev.filter((id) => id !== invoice.invoice)\n  )"
                        ),
                      })
                    ),
                    jsx("TableCell", { className: "font-medium" }, "{invoice.invoice}"),
                    jsx("TableCell", {}, "{invoice.method}"),
                    jsx("TableCell", { className: "text-right" }, "{invoice.amount}"),
                  ]
                ),
                2
              ),
              "  )",
              "})}",
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "compact",
      name: "Compact",
      description: "Denser rows for long lists, using smaller heights and padding on head and cells.",
      controls: [
        control.select("density", "Density", ["default", "compact"] as const, "compact", {
          description: "Not a prop: `compact` sets `h-8` on `TableHead` and `py-1` on `TableCell` via `className`.",
          propType: "—",
        }),
        control.boolean("striped", "Striped", false, {
          description: "Not a prop: tints every other row with `even:bg-muted/50` on `TableRow`.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const head = p.density === "compact" ? "h-8" : undefined
        const cell = p.density === "compact" ? "py-1" : undefined
        return (
          <Table className="w-full max-w-lg">
            <TableCaption>Team members and their roles.</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead className={head}>Name</TableHead>
                <TableHead className={head}>Email</TableHead>
                <TableHead className={cn(head, "text-right")}>Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MEMBERS.map((m) => (
                <TableRow key={m.email} className={p.striped ? "even:bg-muted/50" : undefined}>
                  <TableCell className={cn(cell, "font-medium")}>{m.name}</TableCell>
                  <TableCell className={cell}>{m.email}</TableCell>
                  <TableCell className={cn(cell, "text-right")}>{m.role}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      },
      code: (p) => {
        const compact = p.density === "compact"
        const head = (extra?: string) => [compact ? "h-8" : "", extra ?? ""].filter(Boolean).join(" ") || undefined
        const cell = (extra?: string) => [compact ? "py-1" : "", extra ?? ""].filter(Boolean).join(" ") || undefined
        return jsx("Table", { className: "w-full max-w-lg" }, [
          jsx("TableCaption", {}, "Team members and their roles."),
          jsx("TableHeader", {}, [
            jsx("TableRow", {}, [
              jsx("TableHead", { className: head() }, "Name"),
              jsx("TableHead", { className: head() }, "Email"),
              jsx("TableHead", { className: head("text-right") }, "Role"),
            ]),
          ]),
          jsx("TableBody", {}, [
            "{members.map((member) => (",
            indent(
              jsx("TableRow", { key: expr("member.email"), className: p.striped ? "even:bg-muted/50" : undefined }, [
                jsx("TableCell", { className: cell("font-medium") }, "{member.name}"),
                jsx("TableCell", { className: cell() }, "{member.email}"),
                jsx("TableCell", { className: cell("text-right") }, "{member.role}"),
              ])
            ),
            "))}",
          ]),
        ])
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves between interactive elements inside cells (links, buttons, checkboxes). While the table is wider than its container, the container is a tab stop too." },
      { key: "ArrowLeft / ArrowRight", action: "Scrolls the table when its container has focus." },
    ],
    aria: [
      "Native `<table>`, `<thead>`, `<th>` and `<td>` elements give screen readers row/column navigation and header announcements for free.",
      "`TableCaption` renders a `<caption>`, which becomes the table's accessible name.",
      "While the table overflows, its container has `tabindex=\"0\"` and `role=\"region\"`, named by `scrollLabel`, else the table's own name (`aria-labelledby`, `aria-label` or `TableCaption`), else \"Table\".",
      "`TableHead` renders `<th>`. Add `scope=\"col\"` (or `scope=\"row\"` for row headers in the first column) when the header relationship is ambiguous.",
      "Selected rows use `data-state=\"selected\"` for styling only. Expose selection with a checkbox or `aria-selected` in an interactive grid.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: use `TableHead` for header cells, never bold `TableCell`s, so headers are programmatically associated with data.",
      "WCAG 1.3.2 Meaningful Sequence: don't use tables for page layout; screen readers announce them as data tables.",
      "WCAG 2.1.1 Keyboard: an overflowing table is focusable, so it can be scrolled without a pointer. The container shows a focus ring.",
      "WCAG 1.4.10 Reflow: wide tables scroll horizontally inside their container, which is allowed for two-dimensional data. Keep the first column meaningful when scrolled.",
      "If you make the table sortable, put the sort control in a button inside `TableHead` and set `aria-sort` on that `<th>`.",
    ],
  },
})
