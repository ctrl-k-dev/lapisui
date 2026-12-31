import { ChevronDownIcon, FileTextIcon, Link2Icon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { ButtonGroup } from "@ctrl-k/lapis-react/components/button-group"
import { CopyButton, useCopy } from "@ctrl-k/lapis-react/components/copy-button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu"
import { toast } from "@ctrl-k/lapis-react/components/toast"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const VARIANTS = ["default", "outline", "secondary", "ghost"] as const

const value = control.text("value", "Value", "https://example.com/issues/ENG-42", {
  description: "Text to copy.",
})
const label = control.text("label", "Label", "Copy link", {
  description: "Accessible name and tooltip. Required when there is no text.",
})
const copiedLabel = control.text("copiedLabel", "Copied label", "Copied", {
  description: "Shown and announced after copying.",
})
const errorLabel = control.text("errorLabel", "Error label", "Couldn't copy", {
  description: "Shown and announced when copying failed.",
})
const variant = control.select("variant", "Variant", VARIANTS, "ghost", {
  description: "Same as on Button, but `ghost` by default.",
})

const results = (p: { copiedLabel: string; errorLabel: string }) => ({
  copiedLabel: nd(p.copiedLabel, "Copied"),
  errorLabel: nd(p.errorLabel, "Couldn't copy"),
})

function CopyIssue(p: { id: string; url: string }) {
  const { copy } = useCopy()

  async function copyWithToast(text: string, copied: string) {
    if (await copy(text)) toast.add({ title: copied, type: "success" })
    else toast.add({ title: "Couldn't copy", type: "error" })
  }
  const copyId = () => copyWithToast(p.id, "Issue ID copied")
  const copyLink = () => copyWithToast(p.url, "Link copied")

  return (
    <ButtonGroup aria-label="Copy issue">
      <Button variant="outline" size="sm" aria-label={`Copy issue ID ${p.id}`} onClick={copyId}>
        {p.id}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon-sm" aria-label="More copy options" />}>
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={copyId}>Copy ID</DropdownMenuItem>
            <DropdownMenuItem onClick={copyLink}>Copy link</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}

export const copyButtonDoc = defineComponent({
  slug: "copy-button",
  name: "Copy button",
  description: "Copies text to the clipboard and shows and announces whether it worked. Includes the useCopy hook.",
  category: "Actions",
  tags: ["copy", "clipboard", "copy to clipboard", "useCopy", "link", "share", "icon button"],
  importPath: "@ctrl-k/lapis",
  subpath: "copy-button",
  imports: ["CopyButton", "useCopy"],
  usage: [
    "Pass the text as `value`. Without children the button is an icon and needs a `label`, which is also its tooltip.",
    "Say what is copied: \"Copy link\", not \"Copy\". This matters most when there are several copy buttons.",
    "With text, add a `label` only when it says more, and start it with the visible text.",
    "Give buttons next to each other their own `icon`, so that people can tell them apart.",
    "To show the value next to the button, use CopyField.",
    "In a menu item or a button of your own, call `copy` from `useCopy()`. It resolves to `true` or `false` and never rejects. A menu closes on click, so confirm with a toast.",
    "Don't put the value in a toast or a log when it can be a secret, such as a token. Say what was copied: \"Token copied\".",
    "Browsers have no clipboard on plain-http origins other than localhost. The button then shows `errorLabel`.",
    "Translate `label`, the visible text, `copiedLabel` and `errorLabel`.",
    "`onClick` runs before the copy. Call `event.preventDefault()` in it to stop the copy.",
  ],
  anatomy: [
    {
      name: "CopyButton",
      description: "A Button with `data-status` set to `idle`, `copied` or `error`. Takes Button's props, with `ghost` as the default variant.",
    },
    { name: "Tooltip", description: "Only without text. Shows `label`, then the result." },
    { name: "Status", description: "Visually hidden `role=\"status\"` next to the button, which announces the result." },
    {
      name: "useCopy",
      description: "Hook that returns `copy(value)` and `status`. `copied` goes back to `idle` after 2 seconds. `error` stays until the next attempt.",
    },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Copy button",
      description: "An icon with a tooltip.",
      controls: [value, label, copiedLabel, errorLabel, variant],
      render: (p) => <CopyButton {...p} />,
      code: (p) =>
        jsx("CopyButton", { value: p.value, label: p.label, ...results(p), variant: nd(p.variant, "ghost") }),
    }),
    defineScenario({
      id: "with-text",
      name: "With text",
      description: "The button is as wide as the longer of its text and `copiedLabel`, so it doesn't move after a copy.",
      controls: [
        { ...value, defaultValue: "src/components/button.tsx" },
        control.text("children", "Text", "Copy path", { description: "Visible text.", propType: "ReactNode" }),
        copiedLabel,
        errorLabel,
        { ...variant, defaultValue: "outline" },
      ],
      render: ({ children, ...p }) => <CopyButton {...p}>{children}</CopyButton>,
      code: (p) => jsx("CopyButton", { value: p.value, ...results(p), variant: nd(p.variant, "ghost") }, p.children),
    }),
    defineScenario({
      id: "own-icons",
      name: "Own icons",
      description: "Two copy buttons side by side, each with an icon for what it copies.",
      controls: [],
      render: () => (
        <div className="flex items-center gap-1">
          <CopyButton value="https://example.com/docs#setup" label="Copy link" icon={<Link2Icon />} />
          <CopyButton value="## Setup" label="Copy Markdown" icon={<FileTextIcon />} />
        </div>
      ),
      code: () => `<div className="flex items-center gap-1">
  <CopyButton value="https://example.com/docs#setup" label="Copy link" icon={<Link2Icon />} />
  <CopyButton value="## Setup" label="Copy Markdown" icon={<FileTextIcon />} />
</div>`,
    }),
    defineScenario({
      id: "split-button",
      name: "Split button",
      description: "Copies an issue ID, or its link from the menu. A toast confirms, as the menu is gone after the click.",
      controls: [],
      render: () => <CopyIssue id="ENG-42" url="https://example.com/issues/ENG-42" />,
      code: () => `const { copy } = useCopy()

async function copyWithToast(text: string, copied: string) {
  if (await copy(text)) toast.add({ title: copied, type: "success" })
  else toast.add({ title: "Couldn't copy", type: "error" })
}
const copyId = () => copyWithToast("ENG-42", "Issue ID copied")
const copyLink = () => copyWithToast("https://example.com/issues/ENG-42", "Link copied")

<ButtonGroup aria-label="Copy issue">
  <Button variant="outline" size="sm" aria-label="Copy issue ID ENG-42" onClick={copyId}>
    ENG-42
  </Button>
  <DropdownMenu>
    <DropdownMenuTrigger render={<Button variant="outline" size="icon-sm" aria-label="More copy options" />}>
      <ChevronDownIcon />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuGroup>
        <DropdownMenuItem onClick={copyId}>Copy ID</DropdownMenuItem>
        <DropdownMenuItem onClick={copyLink}>Copy link</DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</ButtonGroup>`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the button and opens the tooltip of an icon-only one." },
      { key: "Enter / Space", action: "Copies the value. Focus stays on the button." },
    ],
    aria: [
      "The button is a native `<button>`. Its name is `label`, or the visible text without one, and stays the same after a copy.",
      "The result is announced by a `role=\"status\"` element next to the button, again on every press.",
      "The icon and the result text inside the button are hidden from screen readers.",
    ],
    notes: [
      "WCAG 4.1.3 Status Messages: the result is announced without moving focus.",
      "WCAG 1.4.1 Use of Color: a failed copy has its own icon and text, not only a colour.",
      "WCAG 2.2.1 Timing Adjustable: `errorLabel` stays until the next attempt.",
      "WCAG 2.5.3 Label in Name: if you pass both, `label` has to contain the visible text.",
    ],
  },
})
