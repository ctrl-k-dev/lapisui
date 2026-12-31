# ColorPicker

Status: built. The look is being iterated on in the docs site.

## Goals

- A square of color that opens a picker. The base is a palette; each further ability is one boolean prop.
- WCAG 2.2 AA with keyboard, screen reader, touch, zoom and forced colors.
- Built from Lapis parts (`InputGroup`, `Popover`, `Tabs`, `Input`, the Base UI slider). No new dependency.

## Non-goals

A format switch for the user, a "make it fit sRGB" control, gradients, saved colors, props for order, layout or size.

## Assumptions

- Values are strings in one format, a lowercase hex by default. `""` means no color, for optional fields.
- For categories (teams, labels), `data-tone` stays the right choice: a picked hex does not adapt to the theme.

## API

```tsx
<ColorPicker value={color} onValueChange={setColor} />
<ColorPicker codeInput eyeDropper spectrum sliders alpha defaultValue="#205cfc80" name="brand" />
<ColorPicker format="oklch" spectrum defaultValue="oklch(0.68 0.25 25)" onValueCommitted={save} />
```

| Prop | Default | Meaning |
| --- | --- | --- |
| `value`, `defaultValue` | `""` when uncontrolled | A color in `format`. Any notation is read at runtime |
| `format` | `"hex"` | What comes out of the callbacks and the form: `"hex"`, `"rgb"`, `"hsl"` (sRGB) or `"oklch"` (Display P3) |
| `onValueChange` | | `(value, { name, token })`. Every change, including during a drag |
| `onValueCommitted` | | The same, once per finished change: drag end, key press, palette pick, typed code on blur or Enter |
| `showValue` | none | Text beside the square: `"name"`, `"token"`, `"hex"`, `"rgb"`, `"hsl"`, `"oklch"`, or a function of `{ hex, token, name }` |
| `palette` | Lapis | `{ name, color }[]` to offer instead, nine to a row, or a list of those lists, each a row. `[]` drops the palette |
| `codeInput` | `false` | Adds an input to type or paste a hex, `rgb()`, `hsl()` or `oklch()` |
| `eyeDropper` | `false` | Button to pick from the screen, rendered only where `window.EyeDropper` exists |
| `spectrum` | `false` | Adds the Spectrum tab |
| `srgbLine` | `false` | Marks where sRGB ends in the spectrum of `format="oklch"`. Nothing to mark in the other formats |
| `sliders` | `false` | Adds the Sliders tab |
| `alpha` | `false` | Adds opacity. Below 100% the value holds it: `#205cfc80`, `rgb(32 92 252 / 50%)`, `oklch(0.546 0.245 264 / 50%)` |
| `id`, `name`, `disabled`, `required`, `aria-*`, `className` | | As other Lapis form controls |

`id`, `aria-describedby` and `aria-invalid` go to the button.

Features add abilities, never looks. Each has one fixed place.

### Values and types

- The type of the callbacks follows `format`: `ColorValue` is `` `#${string}` | "" ``, `ColorValue<"oklch">` is `` `oklch(${string})` | "" ``. A plain `string` passes as input, as it may come from a database. A literal, or typed state, in the wrong format is a type error. So `useState<ColorValue>("#1048e6")` and `useState("#1048e6")` both work without casts.
- A value in another notation is converted, and nothing is emitted for it. One that isn't a color is shown as no color, with a dev warning.
- `token` is set for Lapis colors only, `name` for any palette color, and neither for a custom color.
- `onValueChange` fires all through a drag. Save in `onValueCommitted`. When only the final color matters, `defaultValue` with `onValueCommitted` keeps the parent from rendering during a drag.
- Nothing is emitted when the value stays the same.

## Layout

- **Button:** a square filled with the color, at the height of an input, and nothing else by default. A slash when there is no color. With `showValue`, text follows the square inside the button.
- Token names (`blue-700`) appear only with `showValue="token"`: they mean nothing to end users. A color without a name or token shows its code in `format`.
- `showValue` never changes the value.
- A screen reader hears the text on the button first, then the plain name, hex and opacity that it doesn't already hold. Names from a `showValue` function are also said in the palette.
- **Popover:** `PopoverContent` at its default width. Tabs only when there are two or more panels. All panels share one height, so switching doesn't move the popover. Opacity sits below the panels, then the code input with the eyedropper at its end. Without `codeInput`, the eyedropper is a button with text.
- With only the palette, picking a color closes the popover and returns focus to the trigger, also for the color that was already selected. With any other feature on, it stays open, as there is more to adjust. Escape or an outside click closes it, and Escape returns focus to the trigger.
- Tabs start on Palette, and reopening returns to the last tab used.

## Palette

Nine Lapis hues (columns) by eleven shades, 50 to 950 (rows). The values are those in `packages/tokens/tokens/primitive/color.json`; a test fails if they drift. Cells are at least 24 by 24 px, with a hairline edge that keeps near-background shades visible in both themes.

- `role="grid"` with rows and `gridcell`s, `aria-selected` on the chosen one, names in plain words with the hex, like "Dark blue, #1048e6".
- One tab stop: the selected cell, else the first.
- `palette` is a list, not an object, so that its order is the app's. In a list of lists each inner list is a row. More than nine wrap, and a shorter row leaves its space empty. The ARIA rows are the rows shown.
- Up and down keep to the column, and go past rows too short to have it.
- Arrows move focus without changing the value. Home / End go to the row's ends, Ctrl+Home / Ctrl+End to the grid's. Enter or Space picks.
- Selection shows a check in black or white, whichever contrasts more, so it never relies on color alone.
- Picking keeps the current opacity.
- Colors outside sRGB: with `format="oklch"` a cell is painted and returned exactly as given, and a Lapis color as its token. With the others, it is painted as the hex that is returned.
- The check compares as precisely as the value does. In sRGB formats that is by hex. With `oklch` it is exact, except for a value no finer than a hex (it is what that hex converts to), which matches any color with that hex. So a saved hex keeps its check, also after it has come back as an `oklch()`.
- Dev warnings for an app's own palette, once each: a color that can't be read, a name used twice, and in sRGB formats a color outside sRGB (suggesting `format="oklch"`) or two that become the same hex.

## Spectrum

- A saturation (x) by brightness (y) area holding two visually hidden `<input type="range">`, "Saturation" and "Brightness", both reporting both values in `aria-valuetext`. One tab stop. A screen reader can still reach each one.
- Arrows move by 1, Shift+Arrow by 10. Page Up / Down change brightness by 10. Home / End go to the ends of saturation. The arrow's axis decides which input has focus. Left and right are physical in RTL too, because the gradient doesn't mirror.
- Click or drag anywhere. Drag uses pointer capture and `touch-action: none`.
- A hue slider below it.

With `format="oklch"` the same area covers Display P3: its saturation, brightness and hue are those of P3's own red, green and blue. So it stays a full rectangle where every point is a color, with no gaps to steer around. That was chosen over lightness by chroma, whose P3 shape is a triangle that changes with the hue. The hue in degrees is therefore not the `oklch()` hue, which the sliders have.

With `srgbLine`, a white line on black marks where sRGB ends, labelled "sRGB" at the bottom, where the area is black. The area's description says what the line means, and the inputs add ", outside sRGB" to their value past it. It is off by default: it matters to people who design for both ranges, and is only noise to someone picking a color.

It is painted with CSS gradients of `oklch()` stops, close enough together to come out as P3, so it needs no canvas and nothing Lapis doesn't already need. On an sRGB screen the browser clips them: colors outside sRGB look like the nearest ones in it, and near the top right of a red or pink the area is up to 7% darker than the color picked there. The thumb and the button are right on any screen.

## Sliders

Hue, saturation and brightness, each a gradient slider with a visible label and a number field. The number field gives an exact, no-drag path (WCAG 2.5.7).

With `format="oklch"` they are lightness (percent), chroma (0 to 0.37, the most Display P3 has, by 0.001) and hue. Not every combination exists in P3, so:

- Lightness and hue always go where they are put. Chroma gives way, to the most there is for them.
- The chroma asked for is remembered, and comes back as soon as lightness and hue allow it. Setting chroma, or a color from elsewhere, replaces it.
- Chroma stops at the most there is. Its track is bare past that, and a screen reader hears "the most for this lightness and hue".
- Each track shows the colors that moving that slider gives, after this rule.
- A color past P3 that comes in as a value or a palette color stays as it is, also when its opacity changes. The first move of another slider or the spectrum brings it inside.

Gradient sliders use Base UI's slider with a visible thumb outlined at 3:1 on any color. Hue is announced in degrees, chroma as a number, the rest in percent.

## Color state

The color is kept as OKLCH at full precision and is never clipped inside the picker. The palette holds the exact token values, and a pasted `oklch()` is kept as typed. In an sRGB format it becomes a hex only on its way out, with each channel clipped to sRGB: the same result as a browser showing that `oklch()` on an sRGB screen. `rgb()` and `hsl()` are written from that hex.

With `format="oklch"` it goes out as it is, written like the tokens: `oklch(0.546 0.245 264)`. Colors the picker makes are rounded to four decimals for lightness and chroma and one for hue, finer than a screen shows. A hex gets one digit more for chroma and hue, so that it always converts back.

The spectrum's positions (HSV, of sRGB or of P3) are kept beside it, because a color doesn't hold the hue of a grey, or the hue and saturation of black. Dragging through them loses nothing. A controlled value that equals the last emitted one resets neither. An outside change does.

From empty, the sliders start at Blue 600 and nothing is emitted until the user acts.

Without `alpha`, a translucent value is treated as opaque, with a dev warning.

## Code input

- Takes any of the four formats, with spaces or commas. Shows the one in `showValue`, else `format`.
- Each format is written as the shortest text that reads back as the same hex, so pasting what is shown never shifts a color.
- In an sRGB format, an `oklch()` outside sRGB comes out as the hex a browser would show for it on an sRGB screen.
- With `format="oklch"` and a hex, `rgb()` or `hsl()` in `showValue`, a color outside sRGB has no exact code. The button and the input then show the nearest with "≈" before it, and a screen reader hears "about".
- Six digits (and eight, with `alpha`) apply as typed. Three digits apply on blur or Enter, so "#fff" on the way to "#fff000" doesn't flash white. `#` is optional and whitespace is trimmed.
- An incomplete code on blur is kept, never silently replaced: the input gets `aria-invalid`, a visible message ("Enter a color code, like #205cfc", in the format shown) tied by `aria-describedby`. Escape restores the last color, and a second one closes the popover. Tabbing out with an unfinished code keeps the popover open to show the message. Closing it with Escape or an outside click drops what was typed. Any valid change clears it.
- Clearing the input sets `""`.

## Accessibility

- The trigger is named by its label and also conveys the current value. The popover is a named dialog.
- An eyedropper result is announced in one polite `role="status"`. Cancelling is silent. Focus stays on the button. The browser gives an sRGB hex, whatever the `format`.
- Forced colors: swatches and gradients use `forced-color-adjust: none`; thumbs, focus and selection stay visible.
- Focus rings are the Lapis ring at 3:1. Transitions respect reduced motion.
- Reflows at 320 px and with 200% text.
- Disabled dims once to 60%, by its own prop and in a disabled `FieldSet`.
- Dev warning when `eyeDropper` is on without `codeInput`, `spectrum` or `sliders`: the button is hidden in some browsers, leaving no way to a custom color.

Manual checks: VoiceOver + Safari, NVDA + Firefox and Chrome.

## Rendering

- What is in the popover is its own component, which only exists while it is open. A closed picker renders its button.
- An app's palette is parsed once for each content, so one written inline costs a comparison. The last 32 are kept. Names are looked up in a `Map`.
- The palette grid is memoized on its rows, the selected cell and its labels as one string. A drag of opacity or a slider renders none of its cells, unless the selected one changes.
- No `requestAnimationFrame` batching: a drag of the spectrum has no long tasks without it.

## Bundle

Every feature ships with the component. Measured at about 88 kB min+gzip alone, of which about 12 kB is the picker and the rest is Base UI and Lapis parts it shares with other components. Too little to load lazily.

## Plan

1. Color math and palette, with tests.
2. Component, with unit and axe tests, and the disabled case.
3. Docs registry with one scenario per configuration.
4. Screenshot baselines, closed and open, and the bundle budget.

## Open questions

- Should all panels share one height? It keeps the popover still, but leaves space under Sliders.
