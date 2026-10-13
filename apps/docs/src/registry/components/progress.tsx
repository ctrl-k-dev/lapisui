import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@ctrl-k/lapis-react/components/progress"

import { control, defineComponent, defineScenario, jsx } from "../define"

export const progressDoc = defineComponent({
  slug: "progress",
  name: "Progress",
  description: "Shows the completion status of a task that takes a while, such as an upload.",
  category: "Feedback",
  tags: ["progress bar", "loading", "upload", "percentage", "status", "indicator"],
  importPath: "@ctrl-k/lapis-react/components/progress",
  imports: ["Progress", "ProgressLabel", "ProgressValue"],
  usage: [
    "Use for determinate work where the percentage is known; pass `value={null}` for indeterminate progress, or use Spinner for short waits.",
    "Always include a `ProgressLabel` so the bar has an accessible name.",
    "Add `ProgressValue` to show the formatted percentage. Pass `format` (Intl.NumberFormat options) for other units.",
    "Track and indicator are rendered for you. Children (label and value) are laid out above the bar.",
    "To show a measurement that isn't task progress (disk usage, a score), use Meter semantics instead.",
  ],
  anatomy: [
    { name: "Progress", description: "Root. Takes `value`, `min` and `max`, and renders the track and indicator." },
    { name: "ProgressLabel", description: "Visible label, linked with `aria-labelledby`." },
    { name: "ProgressValue", description: "Formatted current value, right-aligned." },
    { name: "ProgressTrack / ProgressIndicator", description: "Bar parts. Exported for custom layouts, rendered automatically by `Progress`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Progress",
      description: "A labelled progress bar with its percentage.",
      controls: [
        control.range("value", "Value", 60, {
          min: 0,
          max: 100,
          description: "Current value between `min` and `max`. `null` means indeterminate.",
          propType: "number | null",
        }),
        control.text("label", "Label", "Uploading files", {
          description: "Content of `ProgressLabel`.",
          propType: "ReactNode",
        }),
        control.boolean("showValue", "Show value", true, {
          description: "Renders `ProgressValue` with the formatted percentage.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Progress value={p.value} className="w-60">
          <ProgressLabel>{p.label}</ProgressLabel>
          {p.showValue && <ProgressValue />}
        </Progress>
      ),
      code: (p) =>
        jsx("Progress", { value: p.value, className: "w-60" }, [
          jsx("ProgressLabel", {}, p.label),
          p.showValue ? "<ProgressValue />" : null,
        ]),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "The root renders `role=\"progressbar\"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a formatted `aria-valuetext`.",
      "`ProgressLabel` is wired to the root with `aria-labelledby`.",
      "With `value={null}` `aria-valuenow` is omitted, which screen readers announce as indeterminate.",
    ],
    notes: [
      "WCAG 1.1.1 / 4.1.2 Name, Role, Value: without `ProgressLabel` (or `aria-label`) the progressbar has no name. Always label it.",
      "WCAG 1.4.11 Non-text Contrast: the `bg-primary` indicator must reach 3:1 against the `bg-muted` track. Check after re-theming.",
      "WCAG 4.1.3 Status Messages: screen readers don't reliably announce every value change. Announce completion or failure separately, e.g. with a toast.",
      "WCAG 1.4.1 Use of Color: the fill is the only visual signal, so keep `ProgressValue` (or other text) for users who can't judge length.",
    ],
  },
})
