import { CopyField } from "@ctrl-k/lapis-react/components/copy-field"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const COMMANDS = `git clone https://example.com/acme/web.git
cd web
pnpm install`

const label = control.text("label", "Label", "Clone URL", {
  description: "Accessible name of the value.",
})
const copiedLabel = control.text("copiedLabel", "Copied label", "Copied", {
  description: "Shown and announced after copying.",
})
const errorLabel = control.text("errorLabel", "Error label", "Couldn't copy", {
  description: "Shown and announced when copying failed.",
})

const results = (p: { copiedLabel: string; errorLabel: string }) => ({
  copiedLabel: nd(p.copiedLabel, "Copied"),
  errorLabel: nd(p.errorLabel, "Couldn't copy"),
})

export const copyFieldDoc = defineComponent({
  slug: "copy-field",
  name: "Copy field",
  description: "A read-only value, such as a token, a command or a URL, with a button that copies it.",
  category: "Data display",
  tags: ["copy", "clipboard", "token", "api key", "secret", "command", "url", "snippet", "read-only", "code"],
  importPath: "@ctrl-k/lapis",
  subpath: "copy-field",
  imports: ["CopyField"],
  usage: [
    "Use it for a value people take elsewhere: a token, a shell command, a clone URL. For a value they edit, use Input.",
    "`label` isn't visible. Say above the field what the value is and what to do with it.",
    "Leave the label out of the value: `value` is copied exactly as passed.",
    "A value with a line break is shown on several lines. Long lines scroll and don't wrap, so what people see is what they copy.",
    "Don't repeat the value in a toast or a log when it can be a secret.",
    "Browsers have no clipboard on plain-http origins other than localhost. The button then shows `errorLabel`, and people can still copy by hand, as focus selects the value.",
    "Translate `label`, `copyLabel`, `copiedLabel` and `errorLabel`. The default `copyLabel` is \"Copy\" and the label, which doesn't work in every language.",
    "To copy a value that is already on the page, or that is too long to show, use CopyButton.",
  ],
  anatomy: [
    { name: "CopyField", description: "An InputGroup that holds the value and the button. Takes the props of a `div`." },
    { name: "Value", description: "A read-only, monospace input, or a textarea when the value has a line break." },
    { name: "CopyButton", description: "Copies the value and shows and announces the result." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Copy field",
      description: "A value on one line.",
      controls: [
        label,
        control.text("value", "Value", "https://example.com/acme/web.git", { description: "Text to show and copy." }),
        control.text("copyLabel", "Copy label", "Copy clone URL", {
          description: "Accessible name and tooltip of the button. Default: \"Copy\" and `label`.",
        }),
        copiedLabel,
        errorLabel,
      ],
      render: (p) => <CopyField {...p} className="max-w-sm" />,
      code: (p) =>
        jsx("CopyField", { label: p.label, value: p.value, copyLabel: nd(p.copyLabel, `Copy ${p.label}`), ...results(p) }),
    }),
    defineScenario({
      id: "multi-line",
      name: "Several lines",
      description: "A value with line breaks. Lines that are too long scroll sideways.",
      controls: [{ ...label, defaultValue: "Setup commands" }, copiedLabel, errorLabel],
      render: (p) => <CopyField {...p} value={COMMANDS} copyLabel="Copy setup commands" className="max-w-sm" />,
      code: (p) =>
        `const commands = \`${COMMANDS}\`\n\n` +
        jsx("CopyField", { label: p.label, value: expr("commands"), copyLabel: "Copy setup commands", ...results(p) }),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the value and selects it, then to the button." },
      { key: "Arrow keys", action: "Scroll a value that doesn't fit." },
      { key: "Ctrl+C / ⌘C", action: "Copies the selected value, also where the button can't." },
      { key: "Enter / Space", action: "On the button, copies the value. Focus stays on the button." },
    ],
    aria: [
      "The value is a native `<input readonly>` or `<textarea readonly>`, named by `label`.",
      "The button is named by `copyLabel`, which stays the same after a copy.",
      "The result is announced by a `role=\"status\"` element next to the button, again on every press.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: the value takes focus, so a long one can be scrolled without a mouse.",
      "WCAG 4.1.3 Status Messages: the result is announced without moving focus.",
      "WCAG 2.5.8 Target Size: the button is 24×24px.",
    ],
  },
})
