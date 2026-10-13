# @ctrl-k/lapis-tokens

Design tokens for Lapis, written in [DTCG](https://design-tokens.github.io/community-group/format/) JSON and built with Style Dictionary v5.

## Layers

- `tokens/primitive/`: raw values. Colors (`white`, `black`, `neutral`, `blue`, `red` scales in OKLCH), typography (`font`, `weight`, `text`), shape and motion (`radius`, `duration`, `easing`).
- `tokens/semantic/{light,dark}.json`: `semantic.*` roles that alias primitives (`"{neutral.950}"`). Names follow the shadcn/ui CSS variable contract (`background`, `primary`, `sidebar-ring`, ...).

Components should use semantic tokens. Primitives are there for building new roles.

## Adding a token

1. Add the value under `tokens/primitive/` with `$value` and `$type`.
2. If it is a themeable role, add it to **both** `semantic/light.json` and `semantic/dark.json` as an alias.
3. Run `pnpm build && pnpm test`. The contrast suite (`test/contrast.test.ts`) checks the WCAG 2.1 AA pairs. Add a pair there for any new foreground/background role.

## Outputs (`pnpm build` → `dist/`)

| Import                             | File                  | Contents                                                                                                    |
| ---------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `@ctrl-k/lapis-tokens/css`         | `css/tokens.css`      | `:root` holds the light semantic vars (`--background`, ...), `--radius`, `--font-sans/mono`, and `--lapis-*` primitives. `.dark` overrides the semantic vars. |
| `@ctrl-k/lapis-tokens`             | `index.js`/`index.d.ts` | `tokens`: a typed nested tree with resolved values, `tokens.semantic.light` and `tokens.semantic.dark`. |
| `@ctrl-k/lapis-tokens/tokens.json` | `tokens.json`         | Flat resolved map: `"neutral.500"`, `"semantic.dark.primary"`, ...                                         |

Semantic vars are unprefixed, so shadcn/ui components work without remapping. All aliases are resolved to final values.

```css
@import "@ctrl-k/lapis-tokens/css";
```

```ts
import { tokens } from "@ctrl-k/lapis-tokens";
tokens.semantic.dark.primary; // "oklch(0.707 0.165 264)"
```
