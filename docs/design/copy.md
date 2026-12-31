# Copy: `useCopy`, `CopyButton`, `CopyField`

Copy a value to the clipboard and say truthfully whether it worked.

## Use cases

| Where | Form | Covered by |
| --- | --- | --- |
| Let's Work: file path, raw patch | icon and text | `CopyButton` with children |
| Let's Work: copy link / copy Markdown on a block | icon only, own icon | `CopyButton` with `icon` |
| Let's Work: tokens, commands, clone URLs (7 uses, all monospace, one multi-line) | value in a box | `CopyField` |
| Let's Work: issue ID with a menu | split button | example: `ButtonGroup`, `DropdownMenu`, `useCopy`, toast |
| Lapis: `MessageCopyAction`, Markdown code blocks | icon only | `MessageCopyAction` on the same hook, Markdown on `CopyButton`; public APIs kept |
| Lapis docs: code blocks, icon imports | icon only | `CopyButton` |

## Non-goals

- Copying images or rich text, or values fetched on click.
- Props for how long the check shows, for monospace, or for one line or several. Lapis decides.
- A `document.execCommand` fallback on plain-http origins. It is deprecated. The copy fails and says so.
- A split-button component.
- `LogViewer`: it already reports failure through `onError` and announces a line count of its own.

## API

```tsx
const { copy, status } = useCopy()
// status: "idle" | "copied" | "error"
// copy(value: string): Promise<boolean>, never rejects

<CopyButton value={url} label="Copy link" icon={<Link2Icon />} />
<CopyButton value={path} label="Copy file path">Copy path</CopyButton>
<CopyField label="Token" value={token} />
```

`useCopy()` takes no options. `copied` goes back to `idle` 2 seconds after the last copy. `error` stays until the next attempt, as a time limit on reading a problem would fail WCAG 2.2.1. `copy` resolves to whether it worked, for a menu item that is gone after the click: `if (await copy(id)) toast.add(…)`. A slow earlier copy can't overwrite the result of a later one, and nothing is set after unmount. Neither the value nor the browser's error is logged or passed on.

`CopyButton`: Button's props without `value`, `aria-label` and `children`, plus

| Prop | Type | Default |
| --- | --- | --- |
| `value` | `string` | required |
| `label` | `string` | required without children; the accessible name, and the tooltip when icon only |
| `children` | visible text | none: icon only |
| `icon` | element | `<CopyIcon />` |
| `copiedLabel` | `string` | `"Copied"` |
| `errorLabel` | `string` | `"Couldn't copy"` |
| `variant` / `size` | as Button | `ghost` / `icon-sm`, or `sm` with children |

`onClick` runs before the copy; `event.preventDefault()` in it stops the copy.

`CopyField`: `label` and `value` (required), `copyLabel` (default `Copy ${label}`), `copiedLabel`, `errorLabel`, and the props of a `div`.

## Behaviour

- **Name.** The button's accessible name never changes. A separate visually hidden `role="status"` next to the button announces the result, again on every press.
- **Width.** With text, the idle text and `copiedLabel` share one grid cell, so the button is as wide as the longer one and doesn't move. `errorLabel` joins the cell only while it shows: reserving room for it would leave a gap in every button.
- **Error.** A warning icon in the destructive colour, and `errorLabel` as text or in the tooltip, so colour is not the only signal.
- **Tooltip** (icon only). Button's own, which loads on the first hover or focus. It shows `label`, then `copiedLabel` or `errorLabel`, which is also the button's description while it shows.
- **CopyField** is a read-only input, or a read-only textarea without wrapping when `value` has a line break, in an InputGroup with the button. Keyboard users can reach and scroll it, and focus selects all, so people can still copy by hand where the clipboard is blocked. Always monospace.

## Accessibility

WCAG 4.1.3 (status message), 2.5.3 (label in name: `label` should contain the visible text), 1.4.1, 2.2.1, 2.5.8 (24 px targets), 2.1.1 (overflowing values).
