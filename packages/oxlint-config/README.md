# @ctrl-k/lapis-oxlint-config

Shareable [Oxlint](https://oxc.rs/docs/guide/usage/linter) config for apps built with [Lapis](../../README.md). It enables:

- [`@shadcn/lint`](https://github.com/shadcn-ui/lint) as a JS plugin: design-system rules for Tailwind v4 (`no-restyle` with the Lapis contracts, `no-raw-colors`, `no-arbitrary-values`, `no-inline-styles`, `require-static-classes`)
- A small `lapis` JS plugin (`plugin.js`) for Lapis conventions: `lapis/no-space-utilities` (`gap-*` instead of `space-x/y-*`), `lapis/no-as-child` (the Base UI `render` prop instead of `asChild`) and `lapis/no-dark-colors` (semantic tokens instead of manual `dark:` colors). The class rules only look at `className`/`class` and class helpers (`cn`, `cva`, `clsx`, ...)
- `no-restricted-imports`: import from `@ctrl-k/lapis`, not the internal `@ctrl-k/lapis-react`
- Oxlint's built-in `typescript`, `react`, `import`, `unicorn` and `oxc` plugins with the `correctness` category as errors, plus the typescript-eslint recommended rules outside that category, `rules-of-hooks`, `exhaustive-deps` (warn), the React Compiler rules (`refs`, `immutability`, `purity`, `set-state-in-effect`, ...) and `only-export-components`

## Install

```sh
pnpm add -D oxlint @shadcn/lint @ctrl-k/lapis-oxlint-config
```

Requires Oxlint 1.80 or later (JS plugins), `@shadcn/lint` 0.2.3 or later (`settings.shadcn.themeImports`; older versions ignore it) and Node.js 20.19 or later.

## Use

Oxlint resolves `extends` as file paths (package names only work in `oxlint.config.ts`), so point at the JSON inside `node_modules`:

```jsonc
// .oxlintrc.json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "extends": ["./node_modules/@ctrl-k/lapis-oxlint-config/index.json"],
  // Oxlint does not inherit `settings` through `extends`: copy the preset's block.
  "settings": {
    "shadcn": {
      "ui": ["@ctrl-k/lapis", "@ctrl-k/lapis-react"],
      "themeImports": ["^@ctrl-k/lapis(-react|-tokens|-fonts)?(/|$)"]
    }
  },
  "ignorePatterns": ["dist/**"],
  "overrides": [
    {
      // Your own wrapper components may restyle Lapis parts and tune tokens per theme.
      "files": ["src/components/ui/**"],
      "rules": {
        "shadcn/no-restyle": "off",
        "shadcn/no-arbitrary-values": "off",
        "shadcn/require-static-classes": "off",
        "lapis/no-dark-colors": "off",
        "react/only-export-components": "off"
      }
    }
  ]
}
```

```json
{ "scripts": { "lint": "oxlint", "lint:fix": "oxlint --fix" } }
```

Editor: install the Oxc VS Code extension (`oxc.oxc-vscode`).

### Settings are not inherited

Oxlint takes rules and plugins (including `jsPlugins`) from `extends`, but not `settings` (checked with Oxlint 1.87 and 1.97, in `.oxlintrc.json` and `oxlint.config.ts`). A config that extends the preset gets none of its settings, whether or not it sets `settings` itself. So copy the preset's `settings.shadcn` block (above) and add your entries to it. The preset's settings apply as-is only when it is the config itself (`oxlint -c node_modules/@ctrl-k/lapis-oxlint-config/index.json`), which is how `review_code` in [`@ctrl-k/lapis-mcp`](../mcp) runs it.

## Theme tokens

`shadcn/no-raw-colors` checks color classes against the tokens your Tailwind stylesheet declares (the stylesheet that imports Tailwind, or `tailwind.css` in `components.json`). Tokens from stylesheets in `node_modules` do not count unless the `@import` specifier matches a `settings.shadcn.themeImports` pattern; a matching package also brings the stylesheets it imports from the same package.

Without it, an app that declares one color of its own next to Lapis breaks:

```css
@import "tailwindcss";
@import "@ctrl-k/lapis/globals.css";

@theme {
  --color-promotion-on: oklch(0.62 0.19 35);
}
```

`bg-primary`, `text-muted-foreground` and every other Lapis token is then reported as "not a declared theme color". The preset's pattern, `^@ctrl-k/lapis(-react|-tokens|-fonts)?(/|$)`, matches the Lapis stylesheet chain: `@ctrl-k/lapis/globals.css` imports `@ctrl-k/lapis-react/globals.css`, which imports `@ctrl-k/lapis-fonts` and `@ctrl-k/lapis-tokens/css`. Each hop is a different package, so each needs to match. The packages are listed by name rather than `@ctrl-k/lapis-*`, so another package under the scope does not become part of your theme by accident.

To count another design-system package too, append its pattern: `"themeImports": ["^@ctrl-k/lapis(-react|-tokens|-fonts)?(/|$)", "^@acme/brand/"]`. Inside a pnpm workspace that links Lapis from source, the stylesheets resolve outside `node_modules` and count without the setting; published installs need it.

## `no-restyle` contracts

`className` is for layout (`rules/styling.md`); the preset's contracts open up only what a page legitimately owns:

| Components | Also allowed | Why |
| --- | --- | --- |
| Card/Dialog/Sheet/Drawer/AlertDialog header and footer, `SheetContent`, `Field`, `FieldGroup`, `FieldSet`, `EmptyHeader`/`EmptyContent`, `MessageScrollerContent`, `Tabs` | spacing | Section padding and gaps belong to the page |
| `TableHead`, `TableCell` | spacing, typography | Numeric and code columns |
| `TableRow` | `even:bg-muted/50` | Striped rows |
| `Skeleton` | shape | Placeholders match the shape they stand in for |
| `Command`, `Empty`, `InputGroupAddon`, `ResizablePanelGroup`, `ScrollArea` (+ spacing on `Accordion`) | `border`, `border-t`/`-b`/`-0`, `border-dashed`, `rounded-md`/`-lg`/`-xl` | Frameless containers get framed by the page |
| `FieldLabel`, `Label`, `ProgressLabel`, `MeterLabel` | `font-normal`, `truncate` | Checkbox/radio option labels |
| `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` | everything | Unstyled primitives |
| everything | `tabular-nums` | Numeral alignment only |

Colors are never opened up: use a variant, a categorical `tone` (the `tone` prop on Toggle, ToggleGroupItem, Badge, Meter and Card, or `data-tone="1"`…`"5"` on a wrapper), or a semantic token on a plain wrapper element. The tone utilities (`bg-tone`, `border-tone`, `text-tone`, `text-tone-foreground`, `ring-tone`) are Lapis theme colors, so `no-raw-colors` accepts them.

## Adjusting the preset

| Want                     | Do                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| Warnings while adopting  | Set the rules to `"warn"` in `rules` (or an override).                                               |
| More `no-restyle` contracts | Set `shadcn/no-restyle` again with `allow` and the full `contracts` list (copy the preset's from `index.json`). |
| A note on every message  | Add `"note": "See DESIGN.md"` to your copy of `settings.shadcn`.                                     |
| More component imports   | Add prefixes to `settings.shadcn.ui`.                                                                |
| More theme packages      | Add patterns to `settings.shadcn.themeImports` (keep the Lapis one).                                 |
| Allow `@ctrl-k/lapis-react` | `"no-restricted-imports": "off"`.                                                                 |

Oxlint replaces a rule's options when you configure it again; in `overrides` a severity-only entry (`"shadcn/no-restyle": "warn"`) also drops the options. Always repeat the options (`allow`, `contracts`) with the new severity.

The `lapis` plugin can be used on its own: `"jsPlugins": ["@ctrl-k/lapis-oxlint-config/plugin"]`. It uses the ESLint rule API, so it also loads in ESLint.

Type-aware rules (`oxlint --type-aware`, needs `oxlint-tsgolint`) are not enabled.

## Test

```sh
pnpm --filter @ctrl-k/lapis-oxlint-config test
```
