# @ctrl-k/lapis-tokens

Design tokens for Lapis, written in [DTCG](https://design-tokens.github.io/community-group/format/) JSON and built with Style Dictionary v5.

## Layers

- `tokens/primitive/`: raw values. Colors (`white`, `black` and the `neutral`, `blue`, `red`, `orange`, `amber`, `green`, `teal`, `violet`, `pink` scales in OKLCH), typography (`font`, `weight`, `text`), shape and motion (`radius`, `duration`, `easing`), hover timing (`dwell`: steps such as `dwell.300`, and roles such as `dwell.tooltip` that alias them), elevation (`elevation.0`–`4`, `elevation.dark.*`, `highlight`) and the z-index scale (`layer`).
- `tokens/semantic/{light,dark}.json`: `semantic.*` roles that alias primitives (`"{neutral.950}"`). Names follow the shadcn/ui CSS variable contract (`background`, `primary`, `sidebar-ring`, ...).

Components should use semantic tokens. Primitives are there for building new roles.

## Elevation and layers

| Group                         | CSS variables                                   | Tailwind                          | Notes                                                                                                   |
| ----------------------------- | ----------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Elevation (`semantic.shadow`) | `--shadow-{flat,raised,floating,overlay,toast}` | `shadow-raised`, `shadow-floating` ... | DTCG `shadow` tokens, emitted as comma-joined `box-shadow` lists. Dark: lower alpha plus an inset 1px top highlight. |
| Elevation border              | `--elevation-border-<level>`                    | `border-(--elevation-border-overlay)` | The dark-mode highlight color per level (`transparent` in light).                                     |
| Layer (`layer.*`)             | `--layer-{base,raised,dropdown,sticky,overlay,modal,popover,toast}` | `z-sticky`, `z-modal` ... | z-index scale (0–70) for app code. Lapis overlays stack through Base UI portals and don't use it. |

`test/elevation.test.ts` checks that every level exists in both themes, parses as CSS, grows with the level, and that dark shadows are no stronger than light ones.

## Adding a token

1. Add the value under `tokens/primitive/` with `$value` and `$type`.
2. If it is a themeable role, add it to **both** `semantic/light.json` and `semantic/dark.json` as an alias.
3. Run `pnpm build && pnpm test`. The contrast suite (`test/contrast.test.ts`) checks the WCAG 2.1 AA pairs. Add a pair there for any new foreground/background role. Roles come in pairs (`primary` with `primary-foreground`), and `ring` must reach 3:1 against the background.
4. If components draw the role as a translucent tint (`bg-x/8` in light and `bg-x/10` in dark, `text-x`, like `destructive`, `success` and `warning`), add the tint and its hover alpha over `background`, `card` and `muted` to `test/tint-contrast.test.ts`, plus any focus ring it uses.
5. Expose the role to Tailwind in `packages/react/src/styles/globals.css` (`--color-x: var(--x)` in `@theme inline`) and list it in the docs (`apps/docs/src/lib/tokens.ts`).

Categorical tones: `tone-1` … `tone-5` and `tone-foreground`. One accent color per item that must be told apart (a release, a team), not status. Tone N has the hue of `chart-N` (blue, orange, violet, teal, pink) at a lightness that `test/tone-contrast.test.ts` holds to 3:1 as a graphic on `background`, `card` and `muted`, 4.5:1 as text on `background` and `card`, 4.5:1 behind `tone-foreground`, and the chart palette's distinctness floors. The values are precomputed steps of the primitive ramps rather than a relative-color clamp, so they work in every browser and the tests check the exact colors. `@ctrl-k/lapis-react/globals.css` maps `data-tone="N"` to `--tone`.

Log tokens: `log-background`, `log-foreground`, `log-muted`, `log-gutter`, `log-warning`, `log-highlight(-foreground|-current|-current-outline)` and the 16 ANSI colours `log-ansi-{black…white}` / `log-ansi-bright-*`, for the LogViewer. `test/log-contrast.test.ts` holds every text colour to 4.5:1 on `log-background` and the current-match outline to 3:1. ANSI "black" and "white" are theme-relative (black is the darkest neutral in light and a mid neutral in dark; white is a mid grey in light and near-white in dark) so they stay readable.

Status roles: `destructive` (errors, failures), `success` (healthy, deployed, completed) and `warning` (needs attention, partial, degraded). All three are text colors used on a tint of themselves (Badge `destructive`, `success` and `warning`), so none has a `-foreground` pair. `warning` is amber, not the orange of `chart-2` and `tone-2`: the dark half of the `amber` ramp keeps a hue of 62–67 instead of turning toward orange, so the light theme's `warning` does not read as red.

## Outputs (`pnpm build` → `dist/`)

| Import                             | File                  | Contents                                                                                                    |
| ---------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `@ctrl-k/lapis-tokens/css`         | `css/tokens.css`      | `:root` and `.light` hold the light semantic vars (`--background`, ...). `:root` also has `--radius`, `--font-sans/mono`, and `--lapis-*` primitives. `.dark` overrides the semantic vars, and a `.light` inside it sets them back. `@ctrl-k/lapis-react/globals.css` derives the `rounded-*` steps from `--radius`, doubled and drawn as squircles where `corner-shape` is supported. |
| `@ctrl-k/lapis-tokens`             | `index.js`/`index.d.ts` | `tokens`: a typed nested tree with resolved values, `tokens.semantic.light` and `tokens.semantic.dark`. Also `dwell`: the `dwell` roles (`tooltip`, `submenu`) as numbers of milliseconds, for timers. |
| `@ctrl-k/lapis-tokens/tokens.json` | `tokens.json`         | Flat resolved map: `"neutral.500"`, `"semantic.dark.primary"`, `"semantic.light.shadow.floating"` (CSS string), `"layer.modal"`, ... |

Semantic vars are unprefixed, so shadcn/ui components work without remapping. All aliases are resolved to final values.

```css
@import "@ctrl-k/lapis-tokens/css";
```

```ts
import { tokens } from "@ctrl-k/lapis-tokens";
tokens.semantic.dark.primary; // "oklch(0.707 0.165 264)"
```
