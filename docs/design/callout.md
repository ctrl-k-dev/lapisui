# `Callout`, a popup that points at part of the UI

## Context

Tooltips in Lapis are becoming short labels with no arrow and no animation. Apps still need a way to say "Introducing log search" next to the button it's about: a popup that opens by itself, stays until dismissed, holds a title, text and actions, works on touch and is announced. That is a new component built on Popover, not a Tooltip or Popover option.

Decided with Kevin: the name, the tinted `feature` look with corner icon and glow, a quieter look for unlaunched features, a beacon component, at most one callout open at a time, that the app remembers dismissal, and that a callout opening by itself doesn't take focus. He also confirmed that a beacon stays after someone opens it and clicks away. He dropped the `notice` variant and the dashed edge, and chose the graph-paper corner, a neutral flask, restrained motion that slides, and beacons on the bottom corner. 

## Name: `Callout`

| System | Anchored popup | What "Callout" means there |
|---|---|---|
| [Spectrum Web Components](https://opensource.adobe.com/spectrum-web-components/components/coachmark/), [Coinbase](https://cds.coinbase.com/llms/web/components/Coachmark.txt), [Carbon](https://www.carbondesignsystem.com/articles/tools-for-designing-onboarding-experiences) | Coachmark | no use found on the pages I read |
| [Fluent 9](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-teaching-popover) | TeachingPopover | [v8 Callout](https://github.com/microsoft/fluentui/blob/master/packages/react-examples/src/react/Callout/docs/CalloutOverview.md): "an anchored tip" |
| [Atlassian](https://unpkg.com/@atlaskit/spotlight@4.2.19/constellation/index/usage.mdx) | Spotlight | no use found on the pages I read |
| [Primer](https://primer.style/product/ui-patterns/feature-onboarding/) | Teaching bubble (a Popover) | not in its component list |
| [Radix Themes](https://www.radix-ui.com/themes/docs/components/callout) | none | a message block in the page, like our Alert |

Alert must stop using the word, or people and AI agents will pick the wrong component. In the same PR:

- Alert's description becomes "A message in the page that draws attention to...", its `callout` tag goes, and its `role="note"` advice says "static notes".
- Callout's docs open with the difference: Callout floats and points at a control, Alert sits in the page.
- Callout gets the search tags `coachmark`, `teaching popover`, `spotlight` and `feature announcement` and `beta`.

The repo's shadcn skill says "Callouts use Alert". It's vendored, so the new Callout docs carry the correction instead.

## Two components

| | `Callout` | `CalloutBeacon` |
|---|---|---|
| Shows as | A popup that opens by itself | A small bullseye on the control. Clicking it opens the same popup. |
| How many | One open on the page, ever | Any number of beacons, but opening one uses the same single place |
| Use for | The one thing worth interrupting for | Everything else the person hasn't tried yet |

## Variants

| | `feature` (default) | `experimental`, `alpha`, `beta`, `preview` |
|---|---|---|
| Use | Launched and new | Not launched yet. All four look the same and differ only in the word. |
| Label | "New" above the title, in `primary` | A flask before the title and the word after it, in body text colour. The flask is `muted-foreground`, so no new colour is needed. |
| Corner | Large faint megaphone and a glow | Faint graph-paper grid, 60% opacity, faded out by 52% of the radius |
| Edge | Solid, tinted | Solid, neutral |
| Surface | Tint of the colour over popover: 8% light, 16% dark. Corner glow of 22% light, 20% dark, gone by 65% of the radius | Popover, no tint |
| Title | 18 px | 15 px |
| Close button | Primary | Secondary |

There is no general-purpose variant: callouts are only for new and unlaunched features. For "GitHub access expires Friday", use Alert. For "Saved to Drafts", use Toast. For anything opened by a click, use Popover.

- Normal Lapis buttons and links work on the tint. The flask variants are deliberately quieter than `feature`: they inform, they don't celebrate.
- Sparkles and purple are avoided because Lapis uses them for AI.
- A beta callout is dismissed once, but the feature stays beta. Docs tell apps to keep a Badge on the feature itself.
- Lowest text contrast measured on `feature` in the mockup, including the glow: 5.50:1 light, 4.83:1 dark (both the link). The `feature` tints are the tokens `callout`, `callout-border` and `callout-glow`, with contrast tests. Links belong in `CalloutActions`: at full strength in the corner, the glow leaves `primary` text only 4.27:1 light and 3.79:1 dark. On the flask variants, text directly on a full-strength grid line measures at least 5.30:1 in both themes.

### Wording and translation

- The word is always visible. A flask alone would mean something only to screen readers.
- The words are a fixed list, set by `variant`, so they mean the same in every app. An optional `label` prop is only for translating them.
- The word flows after the title and never breaks in the middle. When it doesn't fit, it moves to its own line, and the popup grows taller. Checked with German ("Vorschauversion") and Arabic.
- In right-to-left languages the corner art, beacon and actions mirror.

### Motion 

| Moment | Motion |
|---|---|
| Callout opens by itself | 200 ms fade and 8 px slide away from its anchor, the distance Popover uses |
| `feature` beacon first appears | 150 ms fade, then one 1.2 s pulse |
| Other beacons appear | 150 ms fade |
| Opened from a beacon | The same in 100 ms |
| Callout closes | 100 ms fade and 8 px slide back |
| Beacon goes away | 100 ms fade |

The slide follows the side the popup is on. No scaling, icon tilt, bounce or repeated pulse. Reduced motion: fades only.

## API

```tsx
const exportRef = useRef<HTMLButtonElement>(null)

<Button ref={exportRef}>Export</Button>
<CalloutBeacon variant="feature" anchor={exportRef} title="CSV export"
  active={!seen} onDismiss={markSeen}>
  <CalloutDescription>Download any table as a spreadsheet.</CalloutDescription>
  <CalloutActions>
    <a className={buttonVariants({ variant: "link", size: "sm" })} href="/docs/export">Learn more</a>
    <CalloutClose>Got it</CalloutClose>
  </CalloutActions>
</CalloutBeacon>
```

`Callout` takes the same props, so changing how loud an announcement is means changing the component name.

- **`active` and `onDismiss` replace `open` and `onOpenChange`.** `active` means "this person hasn't seen it". The component decides when it opens, because an `open` prop would be wrong whenever another callout has the place.
- **`title` is a string prop,** used for the popup heading, the announcement and the beacon's name ("New: CSV export").
- **`anchor`** is a required ref, so it works on menu triggers and links. If it's empty, nothing renders.
- **`priority`** is an optional number on `Callout`.
- **The app remembers dismissal.** Docs include a `localStorage` example.
- **Fixed, not props:** arrow, motion, offset, focus, Escape, outside click, beacon position. `side` and `align` are placement preferences.
- **`CalloutClose`** is a small Button without `disabled`. Development builds warn if it is missing.
- For a popup that isn't about a new or unlaunched feature, use Popover.

## One open at a time

A small module-level store (`src/lib/callout-slot.ts`) holds the single place. Every mounted `Callout` and `CalloutBeacon` registers with it through `useSyncExternalStore`. No provider is needed. It covers one copy of Lapis per page; two bundled copies would each have their own place.

1. **Who opens by itself:** among active `Callout`s whose control is on screen and not behind a dialog. Highest `priority`, then `feature` before the others, then the control that comes first on the page. The choice is made a frame after mounting, so callouts that mount together compete fairly.
2. **It is never interrupted** by another callout that opens by itself, even one with a higher priority.
3. **The rest become beacons,** including any still waiting for their control to be on screen. They don't open one after another, which would be a tour nobody asked for. They can compete again the next time they mount.
4. **A click always wins.** Opening a beacon closes whatever is open. The closed one isn't dismissed and becomes a beacon.

## Beacon

- 16 px bullseye in a 24 px target, on the control's bottom corner at the inline end, mostly outside it so it doesn't take the control's clicks. The flask variants use a thin dashed ring and a smaller dot, both `muted-foreground`.
- The popup's arrow points at the beacon when opened from it, and at the control when it opens by itself. It never covers the control. If there's no room below, the popup goes above the control with its arrow lined up with the beacon.
- A real button, directly after its control in the tab order. It isn't announced when it appears.
- Rendered in place with `position: fixed`, so write the callout right after its control. In a ButtonGroup it goes inside the group, after its button: its wrapper has no box and no `data-slot`, so the group's corners don't change. Exception: if the control is in a dialog that the callout's JSX is outside of, the beacon portals into that dialog.
- Positioned by about 100 lines of our own (`lib/anchor-view.ts`). Base UI's positioning is only available inside a popup, and an always-open popup would block Escape for a dialog around it. Floating UI isn't a dependency of ours. It measures itself, so transformed and scaled parents work. It follows scrolling, resizing and layout shifts, and moves inward at the edge of the window.
- Hidden while its control is off screen.

## Behaviour

| Situation | Opened by itself | Opened from a beacon |
|---|---|---|
| Focus on opening | Stays put. A polite status region reads label, title and description. | Moves into the popup, since the person asked for it. |
| Tab | From the control into the popup, then on. If the control can't take focus, the popup is last in the tab order. | Normal Popover order, from the beacon. |
| Close button | Dismissed | Dismissed |
| Using the control | Dismissed, and the control does its job | The same, also when only the beacon is showing |
| Escape | Dismissed, unless focus is in another popup, dialog or expanded combobox, or the callout is scrolled out of view. In a dialog, the dialog stays open. | Closes, and the beacon stays |
| Click outside | Stays open | Closes, and the beacon stays |
| Focus on closing | Goes to the control only if it was in the popup | Back to the beacon, or to the control once dismissed |
| Control scrolls off screen | Hidden, not dismissed. Returns with the control. Stays while it holds focus. | The same |
| Dialog or menu opens | Sits on top. Callouts use `z-overlay` (40), below dialogs (50) and popups (60). | The same |
| Control is in a dialog | Portals next to the dialog's popup, inside its portal, at popup level. The dialog itself would clip it. | The same |
| A dialog already covers it | Waits, unannounced | Not reachable |

The popup is a non-modal `dialog`, labelled by the title and described by the description. Tours stay out of scope.

## What was checked in Base UI

A Popover with an `anchor` and no trigger, in jsdom:

- Cancelling the outside-press close works, and Escape closes from anywhere.
- **Tab out of the popup lands on an invisible stop,** in 1.9.0 and in 1.10.0. The 1.10.0 fix (#6258) is for popups that have a trigger. The popup is also last in the tab order. So the callout moves focus itself: from the control into the popup, and from either end of the popup back to the page. Base UI stays at `^1.9.0`.

jsdom can't prove positioning, hiding or what a screen reader says. Those are checked in a browser.

## Bundle size

Minified and gzipped with Rolldown, React excluded, from an existing build. The repo's own size check uses different settings, so its totals will differ.

| App already uses | Added by Popover, Arrow and Close |
|---|---|
| Popover and Button | 0.2 kB |
| Tooltip and Button | 8.7 kB |
| Dialog and Button | 14.0 kB |
| Button only | 29.0 kB |

Our own code comes on top. All of `Callout`, with Popover and Button, measures 66.5 kB in the bundle check. No new dependency. Apps can load the component's subpath with `React.lazy`, since most visits never show one. The bundle check gets a budget of the measured size plus 20%.

## Implementation, one PR

2. **Design doc:** `docs/design/callout.md`, from this plan.
3. **Beacon positioning prototype,** in a browser, before the API is final. Done: see Beacon.
4. **Tokens:** callout tints for `feature` in `packages/tokens`, with contrast tests in both themes.
5. **Components:** `packages/react/src/components/callout.tsx` holds `Callout`, `CalloutBeacon` and their parts, exported from `src/index.ts`.
   - Reuse `Popover`, `PopoverTitle` and `PopoverDescription` from `popover.tsx`, `OutsideFieldSet` from `lib/outside-fieldset.tsx`, and `Button`.
   - Use Base UI's Positioner, Popup and Arrow directly, as `lib/log-viewer-problems.tsx` does. `PopoverContent` is unchanged.
   - `src/lib/callout-slot.ts` is plain logic with no React, tested on its own. `src/hooks/use-callout.ts` handles tab order, announcement and visibility.
6. **Tests:** `components/__tests__/callout.test.tsx` for the behaviour table, `lib/__tests__` for every rule in "One open at a time", plus axe.
7. **Docs:** `apps/docs/src/registry/components/callout.tsx` with scenarios for each variant, a page with several beacons, competing callouts, remembered dismissal, scrolling and an anchor in a dialog. Reword Alert as described above. Cross-link Alert, Popover, Tooltip and Toast. Regenerate the MCP index.
8. **Bundle budget** in `packages/react/scripts/bundle-check.mjs`.
9. **Parity review**, then a draft PR.

## Verification

- `pnpm typecheck && pnpm lint && pnpm test:unit && pnpm build`, the bundle size check, then the e2e audits and screenshot baselines.
- New Playwright test in Chromium and Firefox: Tab order with a real browser, scrolling the anchor away and back, a dialog opening over it, an anchor in a dialog, Escape with a menu open, beacon placement, and switching between beacons.
- By hand: both themes, 390 px wide, touch, reduced motion, forced colours, and VoiceOver with Safari for the announcement. NVDA is listed as unverified if no Windows machine is available.
