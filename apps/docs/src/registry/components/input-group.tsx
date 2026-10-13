import { useId, useState } from "react"
import { ArrowUpIcon, EyeIcon, EyeOffIcon, SearchIcon } from "lucide-react"

import { Field, FieldDescription, FieldError, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@ctrl-k/lapis-react/components/input-group"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

function TextAddonsDemo(p: { prefix: string; suffix: string; invalid: boolean }) {
  const id = useId()
  return (
    <Field data-invalid={p.invalid || undefined} className="max-w-sm">
      <FieldLabel htmlFor={id}>Website</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          placeholder="example"
          aria-invalid={p.invalid || undefined}
          aria-describedby={p.invalid ? `${id}-error` : `${id}-description`}
        />
        {p.prefix && (
          <InputGroupAddon>
            <InputGroupText>{p.prefix}</InputGroupText>
          </InputGroupAddon>
        )}
        {p.suffix && (
          <InputGroupAddon align="inline-end">
            <InputGroupText>{p.suffix}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
      {p.invalid ? (
        <FieldError id={`${id}-error`}>Enter a domain name without spaces.</FieldError>
      ) : (
        <FieldDescription id={`${id}-description`}>
          Your site will be at {p.prefix}your-name{p.suffix}.
        </FieldDescription>
      )}
    </Field>
  )
}

function PasswordDemo(p: { size: "icon-xs" | "icon-sm"; disabled: boolean }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <Field data-disabled={p.disabled || undefined} className="max-w-sm">
      <FieldLabel htmlFor={id}>Password</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          type={visible ? "text" : "password"}
          defaultValue="correct-horse-battery"
          autoComplete="current-password"
          disabled={p.disabled}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size={p.size}
            aria-label="Show password"
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
            disabled={p.disabled}
          >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  )
}

const MAX_LENGTH = 280

function TextareaDemo(p: { align: "block-end" | "block-start"; rows: number }) {
  const id = useId()
  const [value, setValue] = useState("")
  return (
    <Field className="max-w-md">
      <FieldLabel htmlFor={id}>Reply</FieldLabel>
      <InputGroup>
        <InputGroupTextarea
          id={id}
          rows={p.rows}
          maxLength={MAX_LENGTH}
          placeholder="Write a reply…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby={`${id}-count`}
        />
        <InputGroupAddon align={p.align} className={p.align === "block-end" ? "border-t" : "border-b"}>
          <InputGroupText id={`${id}-count`}>
            {value.length}/{MAX_LENGTH} characters
          </InputGroupText>
          <InputGroupButton variant="default" size="icon-xs" className="ml-auto" aria-label="Send reply">
            <ArrowUpIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  )
}

function ShortcutDemo(p: { modifier: "⌘" | "Ctrl"; shortcutKey: string }) {
  return (
    <InputGroup className="max-w-sm">
      <InputGroupInput
        placeholder="Search docs…"
        aria-label="Search docs"
        aria-keyshortcuts={`${p.modifier === "⌘" ? "Meta" : "Control"}+${p.shortcutKey}`}
      />
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupAddon align="inline-end">
        <KbdGroup>
          <Kbd>{p.modifier}</Kbd>
          <Kbd>{p.shortcutKey}</Kbd>
        </KbdGroup>
      </InputGroupAddon>
    </InputGroup>
  )
}

export const inputGroupDoc = defineComponent({
  slug: "input-group",
  name: "Input Group",
  description: "An input or textarea combined with icons, text or buttons in one bordered control.",
  category: "Forms",
  tags: ["input", "addon", "prefix", "suffix", "icon", "search", "textarea"],
  importPath: "@ctrl-k/lapis-react/components/input-group",
  imports: [
    "InputGroup",
    "InputGroupAddon",
    "InputGroupButton",
    "InputGroupInput",
    "InputGroupText",
    "InputGroupTextarea",
  ],
  usage: [
    "Use for search fields, URL or currency inputs, and inputs with an inline action.",
    "Always use `InputGroupInput` or `InputGroupTextarea` inside an InputGroup, never a raw Input.",
    "Put icons, `InputGroupText` and `InputGroupButton` in an `InputGroupAddon`. Set `align` to `inline-start`, `inline-end`, `block-start` or `block-end`.",
    "Clicking an addon focuses the input, so the whole group acts as one control.",
    "Label the input with a FieldLabel or `aria-label`. An icon addon is not a label.",
    "Place the InputGroup inside a `Field` with a `FieldLabel`. For errors, set `data-invalid` on the Field and `aria-invalid` on InputGroupInput; the group's border turns destructive.",
    "Use `block-start` / `block-end` addons with InputGroupTextarea for toolbars and footers (character counts, send buttons). Add `border-t` / `border-b` to the addon for a divider.",
    "Show a shortcut hint with `Kbd` in an `inline-end` addon, and announce it with `aria-keyshortcuts` on the input.",
  ],
  anatomy: [
    { name: "InputGroup", description: "Bordered `role=\"group\"` container. Shows the focus ring when the input is focused." },
    { name: "InputGroupInput / InputGroupTextarea", description: "The borderless control." },
    { name: "InputGroupAddon", description: "Slot for icons, text or buttons. `align` sets its position." },
    { name: "InputGroupText", description: "Muted inline text, e.g. a unit or prefix." },
    { name: "InputGroupButton", description: "Compact Button sized for addons (`xs`, `sm`, `icon-xs`, `icon-sm`)." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Input Group",
      description: "A search input with a leading icon and a trailing result count or button.",
      controls: [
        control.text("placeholder", "Placeholder", "Search…", {
          description: "Placeholder of `InputGroupInput`.",
          propType: "string",
        }),
        control.select("trailing", "Trailing addon", ["text", "button", "none"] as const, "text", {
          description: "What sits in the `inline-end` addon.",
          propType: "—",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the input; the group dims via `has-disabled`.",
        }),
      ],
      render: (p) => (
        <InputGroup className="max-w-sm">
          <InputGroupInput placeholder={p.placeholder} aria-label="Search" disabled={p.disabled} />
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          {p.trailing !== "none" && (
            <InputGroupAddon align="inline-end">
              {p.trailing === "text" ? (
                <InputGroupText>12 results</InputGroupText>
              ) : (
                <InputGroupButton variant="secondary" disabled={p.disabled}>
                  Search
                </InputGroupButton>
              )}
            </InputGroupAddon>
          )}
        </InputGroup>
      ),
      code: (p) =>
        jsx("InputGroup", {}, [
          jsx("InputGroupInput", { placeholder: p.placeholder, "aria-label": "Search", disabled: p.disabled }),
          jsx("InputGroupAddon", {}, "<SearchIcon />"),
          p.trailing === "none"
            ? null
            : jsx(
                "InputGroupAddon",
                { align: "inline-end" },
                p.trailing === "text"
                  ? jsx("InputGroupText", {}, "12 results")
                  : jsx("InputGroupButton", { variant: "secondary", disabled: p.disabled }, "Search")
              ),
        ]),
    }),
    defineScenario({
      id: "text-addons",
      name: "Prefix and suffix",
      description: "Text addons around a URL input, with label, description and error state.",
      controls: [
        control.text("prefix", "Prefix", "https://", {
          description: "Demo only: `InputGroupText` in the `inline-start` addon. Empty hides it.",
          propType: "—",
        }),
        control.text("suffix", "Suffix", ".lapis.dev", {
          description: "Demo only: `InputGroupText` in the `inline-end` addon. Empty hides it.",
          propType: "—",
        }),
        control.boolean("invalid", "Invalid", false, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on InputGroupInput.",
          propType: "boolean (aria-invalid)",
        }),
      ],
      render: (p) => <TextAddonsDemo {...p} />,
      code: (p) =>
        jsx("Field", { "data-invalid": p.invalid }, [
          jsx("FieldLabel", { htmlFor: "website" }, "Website"),
          jsx("InputGroup", {}, [
            jsx("InputGroupInput", {
              id: "website",
              placeholder: "example",
              "aria-invalid": p.invalid,
              "aria-describedby": p.invalid ? "website-error" : "website-description",
            }),
            p.prefix ? jsx("InputGroupAddon", {}, jsx("InputGroupText", {}, p.prefix)) : null,
            p.suffix ? jsx("InputGroupAddon", { align: "inline-end" }, jsx("InputGroupText", {}, p.suffix)) : null,
          ]),
          p.invalid
            ? jsx("FieldError", { id: "website-error" }, "Enter a domain name without spaces.")
            : jsx("FieldDescription", { id: "website-description" }, `Your site will be at ${p.prefix}your-name${p.suffix}.`),
        ]),
    }),
    defineScenario({
      id: "with-button",
      name: "With button",
      description: "An icon InputGroupButton that shows or hides a password.",
      controls: [
        control.select("size", "Button size", ["icon-xs", "icon-sm"] as const, "icon-xs", {
          description: "`size` of InputGroupButton. Text buttons use `xs` (default) or `sm`.",
          propType: `"xs" | "sm" | "icon-xs" | "icon-sm"`,
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the input and the button; set `data-disabled` on the Field to dim the label.",
        }),
      ],
      render: (p) => <PasswordDemo key={p.size} {...p} />,
      code: (p) =>
        [
          "const [visible, setVisible] = useState(false)",
          "",
          jsx("Field", { "data-disabled": p.disabled }, [
            jsx("FieldLabel", { htmlFor: "password" }, "Password"),
            jsx("InputGroup", {}, [
              jsx("InputGroupInput", {
                id: "password",
                type: expr(`visible ? "text" : "password"`),
                autoComplete: "current-password",
                disabled: p.disabled,
              }),
              jsx(
                "InputGroupAddon",
                { align: "inline-end" },
                jsx(
                  "InputGroupButton",
                  {
                    size: p.size,
                    "aria-label": "Show password",
                    "aria-pressed": expr("visible"),
                    onClick: expr("() => setVisible((v) => !v)"),
                    disabled: p.disabled,
                  },
                  "{visible ? <EyeOffIcon /> : <EyeIcon />}"
                )
              ),
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "textarea",
      name: "Textarea",
      description: "InputGroupTextarea with a block addon holding a character count and a send button.",
      controls: [
        control.select("align", "Addon align", ["block-end", "block-start"] as const, "block-end", {
          description: "`align` of the addon: below or above the textarea.",
          propType: `"inline-start" | "inline-end" | "block-start" | "block-end"`,
        }),
        control.number("rows", "Rows", 3, {
          min: 2,
          max: 8,
          description: "Native `rows` on InputGroupTextarea.",
          propType: "number",
        }),
      ],
      render: (p) => <TextareaDemo {...p} />,
      code: (p) =>
        [
          "const [value, setValue] = useState(\"\")",
          "",
          jsx("Field", {}, [
            jsx("FieldLabel", { htmlFor: "reply" }, "Reply"),
            jsx("InputGroup", {}, [
              jsx("InputGroupTextarea", {
                id: "reply",
                rows: p.rows,
                maxLength: 280,
                placeholder: "Write a reply…",
                value: expr("value"),
                onChange: expr("(e) => setValue(e.target.value)"),
                "aria-describedby": "reply-count",
              }),
              jsx("InputGroupAddon", { align: p.align, className: p.align === "block-end" ? "border-t" : "border-b" }, [
                jsx("InputGroupText", { id: "reply-count" }, "{value.length}/280 characters"),
                jsx(
                  "InputGroupButton",
                  { variant: "default", size: "icon-xs", className: "ml-auto", "aria-label": "Send reply" },
                  "<ArrowUpIcon />"
                ),
              ]),
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "with-kbd",
      name: "With shortcut hint",
      description: "A search input showing its keyboard shortcut with Kbd.",
      controls: [
        control.select("modifier", "Modifier", ["⌘", "Ctrl"] as const, "⌘", {
          description: "Demo only: the modifier key shown. Match the user's platform.",
          propType: "—",
        }),
        control.text("shortcutKey", "Key", "K", {
          description: "Demo only: the key shown after the modifier.",
          propType: "—",
        }),
      ],
      render: (p) => <ShortcutDemo {...p} />,
      code: (p) =>
        jsx("InputGroup", {}, [
          jsx("InputGroupInput", {
            placeholder: "Search docs…",
            "aria-label": "Search docs",
            "aria-keyshortcuts": `${p.modifier === "⌘" ? "Meta" : "Control"}+${p.shortcutKey}`,
          }),
          jsx("InputGroupAddon", {}, "<SearchIcon />"),
          jsx(
            "InputGroupAddon",
            { align: "inline-end" },
            jsx("KbdGroup", {}, [jsx("Kbd", {}, p.modifier), jsx("Kbd", {}, p.shortcutKey)])
          ),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the input, then to any buttons in the addons." },
      { key: "Enter / Space", action: "Activates a focused InputGroupButton." },
    ],
    aria: [
      "InputGroup and each InputGroupAddon render `role=\"group\"`.",
      "Addon icons are decorative; give the input an accessible name with a label or `aria-label`.",
      "`aria-invalid` on the input turns the whole group's border and ring destructive.",
      "InputGroupButton defaults to `type=\"button\"`, so it won't submit a surrounding form unless you set `type=\"submit\"`.",
      "A show/hide password button keeps one label (\"Show password\") and reports its state with `aria-pressed`.",
      "`aria-keyshortcuts` on the input announces a shortcut shown with Kbd; the Kbd itself is presentational text.",
      "Link counters or hints in an addon to the control with `aria-describedby`.",
    ],
    notes: [
      "WCAG 1.3.1 / 3.3.2: prefix and suffix text such as `https://` or `USD` is visual only. Include it in the label or `aria-describedby` if it matters.",
      "WCAG 2.4.7 Focus Visible: the focus ring is drawn on the group, so it wraps the input and its addons.",
      "Icon-only InputGroupButtons need an `aria-label`.",
      "WCAG 2.5.8 Target Size: `icon-xs` buttons are 24×24 px, the minimum. Prefer `icon-sm` on touch layouts.",
    ],
  },
})
