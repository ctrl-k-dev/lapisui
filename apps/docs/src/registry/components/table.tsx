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

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const INVOICES = [
  { invoice: "INV001", status: "Paid", method: "Credit card", amount: "$250.00" },
  { invoice: "INV002", status: "Pending", method: "PayPal", amount: "$150.00" },
  { invoice: "INV003", status: "Unpaid", method: "Bank transfer", amount: "$350.00" },
  { invoice: "INV004", status: "Paid", method: "Credit card", amount: "$450.00" },
] as const

export const tableDoc = defineComponent({
  slug: "table",
  name: "Table",
  description: "Styled HTML table parts for displaying rows of structured data.",
  category: "Data display",
  tags: ["data", "grid", "rows", "columns", "list", "invoice", "tabular"],
  importPath: "@ctrl-k/lapis-react/components/table",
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
    "Wide tables scroll horizontally inside their container instead of breaking the layout.",
    "Add a `TableCaption` that says what the table contains; it doubles as its accessible name.",
  ],
  anatomy: [
    { name: "Table", description: "Scroll container plus the `<table>` element." },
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
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves between interactive elements inside cells (links, buttons, checkboxes). The table itself adds no keyboard behaviour." },
    ],
    aria: [
      "Native `<table>`, `<thead>`, `<th>` and `<td>` elements give screen readers row/column navigation and header announcements for free.",
      "`TableCaption` renders a `<caption>`, which becomes the table's accessible name.",
      "`TableHead` renders `<th>`. Add `scope=\"col\"` (or `scope=\"row\"` for row headers in the first column) when the header relationship is ambiguous.",
      "Selected rows use `data-state=\"selected\"` for styling only. Expose selection with a checkbox or `aria-selected` in an interactive grid.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: use `TableHead` for header cells, never bold `TableCell`s, so headers are programmatically associated with data.",
      "WCAG 1.3.2 Meaningful Sequence: don't use tables for page layout; screen readers announce them as data tables.",
      "WCAG 1.4.10 Reflow: wide tables scroll horizontally inside their container, which is allowed for two-dimensional data. Keep the first column meaningful when scrolled.",
      "If you make the table sortable, put the sort control in a button inside `TableHead` and set `aria-sort` on that `<th>`.",
    ],
  },
})
