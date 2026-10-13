import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@ctrl-k/lapis-react/components/sheet"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

export const sheetDoc = defineComponent({
  slug: "sheet",
  name: "Sheet",
  description: "A modal panel that slides in from an edge of the screen for supplementary tasks.",
  category: "Overlay",
  tags: ["drawer", "side panel", "slide over", "modal", "dialog", "offcanvas"],
  importPath: "@ctrl-k/lapis-react/components/sheet",
  imports: [
    "Sheet",
    "SheetClose",
    "SheetContent",
    "SheetDescription",
    "SheetFooter",
    "SheetHeader",
    "SheetTitle",
    "SheetTrigger",
  ],
  usage: [
    "Use for tasks that need more room than a popover but keep the page context visible, such as editing a record, filters or settings.",
    "Every sheet needs a `SheetTitle`; add a `SheetDescription` too. Visually hide them with `sr-only` if the design has no heading.",
    "Pick `side` by purpose: `right` for detail/edit panels, `left` for navigation, `bottom` for mobile action sheets.",
    "Compose the trigger and close buttons with `render`: `<SheetTrigger render={<Button variant=\"outline\" />}>`.",
    "A close button is rendered in the corner by default. Hide it with `showCloseButton={false}` only if the footer has its own close action.",
  ],
  anatomy: [
    { name: "Sheet", description: "Root. Holds open state (`open`, `defaultOpen`, `onOpenChange`)." },
    { name: "SheetTrigger", description: "Opens the sheet." },
    { name: "SheetContent", description: "Portalled modal panel with backdrop. Takes `side` and `showCloseButton`." },
    { name: "SheetHeader", description: "Wraps the title and description." },
    { name: "SheetTitle", description: "Required accessible name of the sheet." },
    { name: "SheetDescription", description: "Supporting text, linked with `aria-describedby`." },
    { name: "SheetFooter", description: "Actions pinned to the bottom of the panel." },
    { name: "SheetClose", description: "Closes the sheet. Use `render` to style it as a Button." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Sheet",
      description: "An edit-profile panel opened from an outline button.",
      controls: [
        control.select("side", "Side", ["top", "right", "bottom", "left"] as const, "right", {
          description: "Edge the panel slides in from. Set on `SheetContent`.",
          propType: `"top" | "right" | "bottom" | "left"`,
        }),
        control.boolean("showCloseButton", "Close button", true, {
          description: "Renders the icon close button in the top-right corner. Set on `SheetContent`.",
        }),
        control.text("title", "Title", "Edit profile", {
          description: "Content of `SheetTitle`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
          <SheetContent side={p.side} showCloseButton={p.showCloseButton}>
            <SheetHeader>
              <SheetTitle>{p.title}</SheetTitle>
              <SheetDescription>
                Make changes to your profile here. Click save when you&apos;re done.
              </SheetDescription>
            </SheetHeader>
            <SheetFooter>
              <Button type="submit">Save changes</Button>
              <SheetClose render={<Button variant="outline" />}>Cancel</SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ),
      code: (p) =>
        jsx("Sheet", {}, [
          jsx("SheetTrigger", { render: expr(`<Button variant="outline" />`) }, "Open sheet"),
          jsx(
            "SheetContent",
            {
              side: nd(p.side, "right"),
              showCloseButton: p.showCloseButton ? undefined : expr("false"),
            },
            [
              jsx("SheetHeader", {}, [
                jsx("SheetTitle", {}, p.title),
                jsx(
                  "SheetDescription",
                  {},
                  "Make changes to your profile here. Click save when you're done."
                ),
              ]),
              jsx("SheetFooter", {}, [
                jsx("Button", { type: "submit" }, "Save changes"),
                jsx("SheetClose", { render: expr(`<Button variant="outline" />`) }, "Cancel"),
              ]),
            ]
          ),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger, opens the sheet and moves focus into it." },
      { key: "Tab / Shift + Tab", action: "Cycles focus through the sheet's controls. Focus is trapped while it's open." },
      { key: "Escape", action: "Closes the sheet and returns focus to the trigger." },
    ],
    aria: [
      "The panel renders `role=\"dialog\"` with `aria-modal=\"true\"`, labelled by `SheetTitle` and described by `SheetDescription`.",
      "The trigger gets `aria-haspopup=\"dialog\"`, `aria-expanded` and `aria-controls`.",
      "With the default `modal` behaviour, focus is trapped in the panel, page scrolling is locked, and clicking the backdrop closes the sheet.",
      "The default close button has the visually hidden label \"Close\".",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: a dialog without `SheetTitle` has no accessible name. Keep the title even if you hide it visually.",
      "WCAG 2.4.3 Focus Order: focus moves to the first focusable element on open and back to the trigger on close. Use `initialFocus` on `SheetContent` if a different starting point makes more sense.",
      "WCAG 2.1.2 No Keyboard Trap: the focus trap is intended for modal dialogs, and Escape and the close button always provide a way out.",
      "WCAG 1.4.10 Reflow: left/right sheets are `w-3/4` (max `sm`) and top/bottom sheets size to content. Keep long content scrollable inside the panel at 400% zoom.",
    ],
  },
})
