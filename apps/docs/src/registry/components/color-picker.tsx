import { useId, useState, type ComponentProps } from "react"

import { ColorPicker } from "@ctrl-k/lapis-react/components/color-picker"
import { Field, FieldDescription, FieldError, FieldLabel } from "@ctrl-k/lapis-react/components/field"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

function ColorField({
  label,
  defaultValue = "#205cfc",
  ...props
}: Omit<ComponentProps<typeof ColorPicker>, "value" | "onValueChange"> & { label: string }) {
  const id = useId()
  const [value, setValue] = useState(defaultValue)
  return (
    <Field data-disabled={props.disabled || undefined} className="max-w-72">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ColorPicker id={id} value={value} onValueChange={setValue} {...props} />
    </Field>
  )
}

function colorCode(label: string, defaultValue: string, props: Record<string, unknown>) {
  return [
    `const [color, setColor] = useState("${defaultValue}")`,
    "",
    jsx("Field", { "data-disabled": props.disabled === true }, [
      jsx("FieldLabel", { htmlFor: "color" }, label),
      jsx("ColorPicker", { id: "color", value: expr("color"), onValueChange: expr("setColor"), ...props }),
    ]),
  ].join("\n")
}

const FORMATS = ["hex", "rgb", "hsl", "oklch"] as const

/** The same blue in each format, for the generated code. */
const BLUE = { hex: "#205cfc", rgb: "rgb(32 92 252)", hsl: "hsl(224 97% 56%)", oklch: "oklch(0.546 0.245 264)" }

const SHOW_VALUES = ["none", "name", "token", "hex", "rgb", "hsl", "oklch"] as const

/** An app's own names for a few Lapis colors, by token. */
const NAMES: Record<string, string> = { "blue-700": "Midnight", "teal-600": "Lagoon", "orange-500": "Ember" }

const BRAND_PALETTE = [
  { name: "Midnight", color: "#14213d" },
  { name: "Harbor", color: "#1f5f8b" },
  { name: "Lagoon", color: "#1b998b" },
  { name: "Moss", color: "#5b8c5a" },
  { name: "Sand", color: "#e9d8a6" },
  { name: "Ember", color: "#e76f51" },
  { name: "Clay", color: "#9b2226" },
]

/** A row each for the brand, its accents and its greys. */
const PALETTE_ROWS = [
  [
    { name: "Midnight", color: "#14213d" },
    { name: "Harbor", color: "#1f5f8b" },
    { name: "Lagoon", color: "#1b998b" },
  ],
  [
    { name: "Moss", color: "#5b8c5a" },
    { name: "Sand", color: "#e9d8a6" },
    { name: "Honey", color: "#e9b44c" },
    { name: "Ember", color: "#e76f51" },
    { name: "Clay", color: "#9b2226" },
    { name: "Plum", color: "#6d2e5b" },
  ],
  [
    { name: "Ink", color: "#1c1c1e" },
    { name: "Slate", color: "#636366" },
    { name: "Fog", color: "#c7c7cc" },
    { name: "Paper", color: "#f9f9fb" },
  ],
]

const VIVID_PALETTE = [
  { name: "Signal red", color: "oklch(0.65 0.29 29)" },
  { name: "Lime", color: "oklch(0.88 0.29 135)" },
  { name: "Electric blue", color: "oklch(0.55 0.26 264)" },
  { name: "Hot pink", color: "oklch(0.68 0.29 350)" },
]

const paletteEntry = ({ name, color }: { name: string; color: string }) => `{ name: "${name}", color: "${color}" },`

function BrandColorForm(p: { codeInput: boolean; required: boolean; invalid: boolean }) {
  const id = useId()
  const [value, setValue] = useState("")
  const describedBy = p.invalid ? `${id}-error` : `${id}-description`
  return (
    <Field data-invalid={p.invalid || undefined} className="max-w-72">
      <FieldLabel htmlFor={id}>Brand color</FieldLabel>
      <ColorPicker
        id={id}
        name="brand"
        codeInput={p.codeInput}
        required={p.required}
        value={value}
        onValueChange={setValue}
        aria-invalid={p.invalid || undefined}
        aria-describedby={describedBy}
      />
      {p.invalid ? (
        <FieldError id={`${id}-error`}>Choose a brand color to publish your page.</FieldError>
      ) : (
        <FieldDescription id={`${id}-description`}>Used for links and buttons on your public page.</FieldDescription>
      )}
    </Field>
  )
}

function CommittedColor() {
  const id = useId()
  const [saved, setSaved] = useState("#6e56cf")
  return (
    <Field className="max-w-72">
      <FieldLabel htmlFor={id}>Highlight color</FieldLabel>
      <ColorPicker id={id} spectrum defaultValue="#6e56cf" onValueCommitted={setSaved} aria-describedby={`${id}-saved`} />
      <FieldDescription id={`${id}-saved`}>Saved as {saved}</FieldDescription>
    </Field>
  )
}

export const colorPickerDoc = defineComponent({
  slug: "color-picker",
  name: "ColorPicker",
  description: "A square of color that opens a picker, with the Lapis palette and optional ways to reach any other color.",
  category: "Forms",
  tags: ["color", "colour", "colour picker", "swatch", "palette", "hex", "eyedropper", "spectrum", "opacity", "form"],
  importPath: "@ctrl-k/lapis",
  subpath: "color-picker",
  imports: ["ColorPicker"],
  usage: [
    "Use it when people choose a color that is theirs, such as a brand color. To tell categories apart (teams, labels), let them choose a `data-tone` instead: a picked hex doesn't adapt to the theme.",
    "Start with the palette alone. Turn on `codeInput` when people have a color to paste, `spectrum` or `sliders` when they need one outside the palette, and `alpha` only when the color is really drawn over something.",
    "`format` sets what the picker returns and submits: `\"hex\"` (the default, such as `#205cfc`), `\"rgb\"`, `\"hsl\"` or `\"oklch\"`. `\"\"` is no color. With `alpha`, a color below 100% holds its opacity, such as `#205cfc80`.",
    "`value` and `defaultValue` can be any string, such as one from a database, and any of the four notations is read. A code written in your source has to be in the picker's `format`, which TypeScript checks. `useState<ColorValue>(\"#205cfc\")` and `useState(\"#205cfc\")` both work.",
    "Use `format=\"oklch\"` when vivid colors matter. It reaches Display P3, the wider range of most phones and newer laptops, and never rounds to a hex. The other formats are sRGB. On an sRGB screen, a color past it looks like the nearest one the screen has.",
    "`onValueChange` runs all through a drag, many times a second. Use `onValueCommitted` to save or fetch: it runs once per finished change (the end of a drag, a key press, a pick, or a typed code on blur or Enter).",
    "When only the final color matters, use `defaultValue` with `onValueCommitted`. Your component then doesn't re-render during a drag.",
    "Both callbacks get `{ name, token }` as a second argument. `token` is there for a Lapis color, `name` for any color of the palette, and neither for a custom color.",
    "Use `showValue=\"name\"` to show most people what they picked, and a format or `\"token\"` only where people work with codes. A color without a name or token shows its code. It only changes what people see, never the value.",
    "Pass `palette` to offer your own colors instead of the Lapis ones, in any of the four notations. Give each a name people will understand: it is what a screen reader says. A list of lists sets the rows.",
    "Pair a visible `FieldLabel` with it through `htmlFor` and `id`. Without room for one, such as in a toolbar, use `aria-label`.",
    "`eyeDropper` only shows its button where the browser can pick from the screen (Chromium, on https), so combine it with `codeInput`, `spectrum` or `sliders`.",
    "Set `name` to submit the color in a form. With `required`, a native submit needs a color.",
  ],
  anatomy: [
    { name: "ColorPicker", description: "The outer element. `className` and other props go to it." },
    { name: "Button", description: "A square filled with the color, at the height of an input. A slash when there is none. With `showValue`, text follows it." },
    { name: "Popover", description: "The palette, a tab each for `spectrum` and `sliders`, and opacity below them with `alpha`. The code input and the eyedropper are last." },
    { name: "Palette", description: "The nine Lapis hues in eleven shades, 50 to 950, or the colors in `palette`, nine to a row or in rows of your own." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "ColorPicker",
      description: "The palette alone. Turn on what people need.",
      controls: [
        control.select("format", "Format", FORMATS, "hex", {
          description: "What the picker returns and submits. `oklch` also reaches the colors of Display P3.",
        }),
        control.select("showValue", "Show value", SHOW_VALUES, "none", {
          description: "Shows the color as text beside the square. Also takes a function that returns the text.",
          propType: `"name" | "token" | "hex" | "rgb" | "hsl" | "oklch" | ((color: ShownColor) => string)`,
        }),
        control.boolean("codeInput", "Code input", false, {
          description: "Adds an input to type or paste a hex, `rgb()`, `hsl()` or `oklch()`.",
        }),
        control.boolean("eyeDropper", "Eyedropper", false, {
          description: "Adds a button to pick from the screen, in browsers that can.",
        }),
        control.boolean("spectrum", "Spectrum", false, {
          description: "Adds a tab with a saturation and brightness area and a hue slider.",
        }),
        control.boolean("srgbLine", "sRGB line", false, {
          description: "Marks where sRGB ends in the spectrum of `format=\"oklch\"`. The other formats end there anyway.",
        }),
        control.boolean("sliders", "Sliders", false, {
          description: "Adds a tab with a slider and a number field for hue, saturation and brightness, or for the parts of `oklch()`.",
        }),
        control.boolean("alpha", "Alpha", false, {
          description: "Adds opacity, which the value holds below 100%.",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents interaction and dims the control.",
        }),
      ],
      render: ({ showValue, ...p }) => (
        <ColorField label="Color" showValue={showValue === "none" ? undefined : showValue} {...p} />
      ),
      code: ({ showValue, format, ...p }) =>
        colorCode("Color", BLUE[format], {
          format: nd(format, "hex"),
          showValue: showValue === "none" ? undefined : showValue,
          ...p,
        }),
    }),
    defineScenario({
      id: "show-value",
      name: "Show the value",
      description: "A plain name for most people, a token or a code for those who work with them.",
      controls: [
        control.select("showValue", "Show value", ["name", "token", "hex", "rgb", "hsl", "oklch"] as const, "name", {
          description: "Shows the color as text beside the square.",
        }),
      ],
      render: (p) => <ColorField label="Accent color" showValue={p.showValue} codeInput defaultValue="#1048e6" />,
      code: (p) => colorCode("Accent color", "#1048e6", { showValue: p.showValue, codeInput: true }),
    }),
    defineScenario({
      id: "own-names",
      name: "Your own names",
      description: "A function returns the text. Screen readers say these names in the palette too.",
      controls: [],
      render: () => (
        <ColorField
          label="Theme color"
          showValue={({ token, name, hex }) => NAMES[token ?? ""] ?? name ?? hex}
          defaultValue="#1048e6"
        />
      ),
      code: () =>
        [
          `const NAMES = { "blue-700": "Midnight", "teal-600": "Lagoon", "orange-500": "Ember" }`,
          "",
          colorCode("Theme color", "#1048e6", {
            showValue: expr(`({ token, name, hex }) => NAMES[token] ?? name ?? hex`),
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "palette",
      name: "Your own palette",
      description: "Named colors instead of the Lapis ones, nine to a row.",
      controls: [],
      render: () => <ColorField label="Brand color" palette={BRAND_PALETTE} showValue="name" defaultValue="#1b998b" />,
      code: () =>
        [
          "const BRAND = [",
          ...BRAND_PALETTE.map((entry) => `  ${paletteEntry(entry)}`),
          "]",
          "",
          colorCode("Brand color", "#1b998b", { palette: expr("BRAND"), showValue: "name" }),
        ].join("\n"),
    }),
    defineScenario({
      id: "palette-rows",
      name: "Palette rows",
      description: "A list of lists: each inner list is a row, in the order you give.",
      controls: [],
      render: () => <ColorField label="Brand color" palette={PALETTE_ROWS} showValue="name" defaultValue="#e76f51" />,
      code: () =>
        [
          "const BRAND = [",
          ...PALETTE_ROWS.flatMap((row) => ["  [", ...row.map((entry) => `    ${paletteEntry(entry)}`), "  ],"]),
          "]",
          "",
          colorCode("Brand color", "#e76f51", { palette: expr("BRAND"), showValue: "name" }),
        ].join("\n"),
    }),
    defineScenario({
      id: "p3",
      name: "Display P3",
      description:
        "`format=\"oklch\"` reaches colors past sRGB, and the sliders are lightness, chroma and hue.",
      controls: [
        control.select("showValue", "Show value", ["oklch", "hex"] as const, "oklch", {
          description: "Shows the color as text beside the square. A hex is marked with ≈ when the color is outside sRGB.",
        }),
      ],
      render: (p) => (
        <ColorField
          label="Accent color"
          format="oklch"
          showValue={p.showValue}
          spectrum
          sliders
          codeInput
          defaultValue="oklch(0.68 0.25 25)"
        />
      ),
      code: (p) =>
        colorCode("Accent color", "oklch(0.68 0.25 25)", {
          format: "oklch",
          showValue: p.showValue,
          spectrum: true,
          sliders: true,
          codeInput: true,
        }),
    }),
    defineScenario({
      id: "srgb-line",
      name: "sRGB line",
      description: "`srgbLine` marks where sRGB ends in the spectrum, for people who design for both ranges.",
      controls: [],
      render: () => (
        <ColorField
          label="Accent color"
          format="oklch"
          showValue="oklch"
          spectrum
          srgbLine
          defaultValue="oklch(0.68 0.25 25)"
        />
      ),
      code: () =>
        colorCode("Accent color", "oklch(0.68 0.25 25)", {
          format: "oklch",
          showValue: "oklch",
          spectrum: true,
          srgbLine: true,
        }),
    }),
    defineScenario({
      id: "p3-palette",
      name: "Vivid palette",
      description: "Colors past sRGB, painted and returned exactly as given. The other formats would only come near them.",
      controls: [],
      render: () => (
        <ColorField
          label="Accent color"
          format="oklch"
          palette={VIVID_PALETTE}
          showValue="name"
          defaultValue="oklch(0.55 0.26 264)"
        />
      ),
      code: () =>
        [
          "const VIVID = [",
          ...VIVID_PALETTE.map((entry) => `  ${paletteEntry(entry)}`),
          "]",
          "",
          colorCode("Accent color", "oklch(0.55 0.26 264)", { format: "oklch", palette: expr("VIVID"), showValue: "name" }),
        ].join("\n"),
    }),
    defineScenario({
      id: "committed",
      name: "Only the final color",
      description: "With `defaultValue` and `onValueCommitted`, nothing around the picker renders during a drag.",
      controls: [],
      render: () => <CommittedColor />,
      code: () =>
        [
          `const [saved, setSaved] = useState("#6e56cf")`,
          "",
          jsx("Field", {}, [
            jsx("FieldLabel", { htmlFor: "color" }, "Highlight color"),
            jsx("ColorPicker", {
              id: "color",
              spectrum: true,
              defaultValue: "#6e56cf",
              onValueCommitted: expr("setSaved"),
              "aria-describedby": "color-saved",
            }),
            jsx("FieldDescription", { id: "color-saved" }, "Saved as {saved}"),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "code-input",
      name: "Code input",
      description: "Type or paste a hex, `rgb()`, `hsl()` or `oklch()` below the palette.",
      controls: [],
      render: () => <ColorField label="Accent color" codeInput />,
      code: () => colorCode("Accent color", "#205cfc", { codeInput: true }),
    }),
    defineScenario({
      id: "spectrum",
      name: "Spectrum",
      description: "Any color, by eye.",
      controls: [],
      render: () => <ColorField label="Highlight color" spectrum defaultValue="#6e56cf" />,
      code: () => colorCode("Highlight color", "#6e56cf", { spectrum: true }),
    }),
    defineScenario({
      id: "sliders",
      name: "Sliders",
      description: "Any color, with exact numbers for hue, saturation and brightness.",
      controls: [],
      render: () => <ColorField label="Background color" sliders defaultValue="#12a594" />,
      code: () => colorCode("Background color", "#12a594", { sliders: true }),
    }),
    defineScenario({
      id: "alpha",
      name: "Alpha",
      description: "Opacity below the palette. The value is an 8-digit hex below 100%.",
      controls: [],
      render: () => <ColorField label="Overlay color" alpha defaultValue="#205cfc80" />,
      code: () => colorCode("Overlay color", "#205cfc80", { alpha: true }),
    }),
    defineScenario({
      id: "everything",
      name: "Everything",
      description: "Every feature on.",
      controls: [],
      render: () => (
        <ColorField label="Color" codeInput eyeDropper spectrum sliders alpha defaultValue="#205cfccc" />
      ),
      code: () =>
        colorCode("Color", "#205cfccc", { codeInput: true, eyeDropper: true, spectrum: true, sliders: true, alpha: true }),
    }),
    defineScenario({
      id: "no-label",
      name: "Without a visible label",
      description: "Where the place makes the purpose clear, such as a toolbar. `aria-label` names it.",
      controls: [],
      render: () => <ColorPicker aria-label="Text color" defaultValue="#005f5a" />,
      code: () => jsx("ColorPicker", { "aria-label": "Text color", defaultValue: "#005f5a" }),
    }),
    defineScenario({
      id: "form",
      name: "In a form",
      description: "With a label, a description, an error and a `name` to submit.",
      controls: [
        control.boolean("codeInput", "Code input", true, {
          description: "Adds an input to type or paste a hex, `rgb()`, `hsl()` or `oklch()`.",
        }),
        control.boolean("required", "Required", true, {
          description: "Blocks a native submit while there is no color.",
        }),
        control.boolean("invalid", "Invalid", false, {
          description: "Demo only: sets `aria-invalid` and shows the error instead of the description.",
          propType: "—",
        }),
      ],
      render: (p) => <BrandColorForm {...p} />,
      code: (p) =>
        [
          `const [color, setColor] = useState("")`,
          "",
          jsx("Field", { "data-invalid": p.invalid }, [
            jsx("FieldLabel", { htmlFor: "brand" }, "Brand color"),
            jsx("ColorPicker", {
              id: "brand",
              name: "brand",
              codeInput: p.codeInput,
              required: p.required,
              value: expr("color"),
              onValueChange: expr("setColor"),
              "aria-invalid": p.invalid,
              "aria-describedby": p.invalid ? "brand-error" : "brand-description",
            }),
            p.invalid
              ? jsx("FieldError", { id: "brand-error" }, "Choose a brand color to publish your page.")
              : jsx("FieldDescription", { id: "brand-description" }, "Used for links and buttons on your public page."),
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the square, opens the popover. On a palette color, picks it. That closes the popover when the palette is all there is in it." },
      { key: "Escape", action: "Closes the popover and returns focus to the button that opened it. In the code input, undoes the typing first." },
      { key: "Tab", action: "Moves between the tabs, the panel and opacity. The palette and the spectrum area are one stop each." },
      { key: "Arrow keys (tabs)", action: "Move between Palette, Spectrum and Sliders. Enter or Space shows the focused one." },
      { key: "Arrow keys (palette)", action: "Move focus one color without picking it. Up and down go past a row that is too short." },
      { key: "Home / End (palette)", action: "Move to the first or last color of the row. With Ctrl, of the palette." },
      { key: "Arrow keys (spectrum)", action: "Left and right change saturation by 1, up and down change brightness by 1. With Shift, by 10." },
      { key: "Page Up / Page Down (spectrum)", action: "Change brightness by 10." },
      { key: "Home / End (spectrum)", action: "Set saturation to 0% or 100%." },
      { key: "Arrow keys (sliders and number fields)", action: "Change the value by 1. With Shift, or with Page Up and Page Down, by 10. Chroma changes by 0.001 and 0.01." },
      { key: "Enter (code input)", action: "Applies what is typed, including a three-digit hex." },
    ],
    aria: [
      "The button's name is its label followed by the color, such as \"Brand color Dark blue, #1048e6\". With `showValue`, the text it shows comes first.",
      "`id`, `aria-describedby` and `aria-invalid` go to the button.",
      "The code input in the popover is named \"Color code\".",
      "The popover is a `dialog` named by the label, or \"Choose color\" without one.",
      "The palette is a `grid` of `gridcell` buttons named in plain words with the hex, like \"Dark blue, #1048e6\", with `aria-selected` on the current one.",
      "The spectrum area is a group with two range inputs, \"Saturation\" and \"Brightness\". Each reports both values in `aria-valuetext`, and a screen reader can reach either.",
      "Hue is announced in degrees and chroma as a number. The others are announced in percent.",
      "With `srgbLine`, the spectrum area is described by what the line means, and its inputs add \"outside sRGB\" past it. With `format=\"oklch\"`, Chroma always does, and says when it is the most for the lightness and hue.",
      "A hex, `rgb()` or `hsl()` for a color outside sRGB is only near it. It is shown with ≈ and read as \"about\".",
      "An unfinished code sets `aria-invalid` on the input when it loses focus, and shows a message in a `role=\"alert\"` that `aria-describedby` points to.",
      "A color picked from the screen is announced in a `role=\"status\"`. Cancelling is silent.",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: every palette color has a name, and a check marks the current one, in black or white, whichever contrasts more.",
      "WCAG 1.4.11 Non-text Contrast: slider thumbs have a white ring between two black ones, so they stand out on any color. Focus rings sit on a gap in the popover's color.",
      "WCAG 2.5.7 Dragging Movements: a click sets the spectrum area and the sliders, and every slider in Sliders and Opacity has a number field.",
      "WCAG 2.5.8 Target Size: palette colors are at least 24 by 24px.",
      "WCAG 3.3.1 Error Identification: an unfinished code stays in the input with a message instead of being replaced, until the popover closes.",
      "The picker doesn't check the contrast of the picked color. Where text goes on it, check that yourself.",
      "In forced colors mode, swatches and gradients keep their colors, and focus is an outline in a system color.",
    ],
  },
})
