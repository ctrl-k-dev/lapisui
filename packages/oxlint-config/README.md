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

Requires Oxlint 1.80 or later (JS plugins) and Node.js 20.19 or later.

## Use

Oxlint resolves `extends` as file paths (package names only work in `oxlint.config.ts`), so point at the JSON inside `node_modules`:

```jsonc
// .oxlintrc.json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "extends": ["./node_modules/@ctrl-k/lapis-oxlint-config/index.json"],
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

## `no-restyle` contracts

`className` is for layout (`rules/styling.md`); the preset's contracts open up only what a page legitimately owns:

| Components | Also allowed | Why |
| --- | --- | --- |
| Card/Dialog/Sheet/Drawer/AlertDialog header and footer, `SheetContent`, `Field`, `FieldGroup`, `FieldSet`, `EmptyHeader`/`EmptyContent`, `MessageScrollerContent`, `Tabs` | spacing | Section padding and gaps belong to the page |
| `TableHead`, `TableCell` | spacing, typography | Numeric and code columns |
| `TableRow` | `even:bg-muted/50` | Striped rows |
| `Skeleton` | shape | Placeholders match the shape they stand in for |
| `Command`, `Empty`, `InputGroupAddon`, `ResizablePanelGroup`, `ScrollArea` (+ spacing on `Accordion`) | `border`, `border-t`/`-b`/`-0`, `border-dashed`, `rounded-md`/`-lg`/`-xl` | Frameless containers get framed by the page |
| `FieldLabel`, `Label`, `ProgressLabel` | `font-normal`, `truncate` | Checkbox/radio option labels |
| `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` | everything | Unstyled primitives |
| everything | `tabular-nums` | Numeral alignment only |

Colors are never opened up: use a variant or a semantic token on a plain wrapper element.

## Adjusting the preset

| Want                     | Do                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| Warnings while adopting  | Set the rules to `"warn"` in `rules` (or an override).                                               |
| More `no-restyle` contracts | Set `shadcn/no-restyle` again with `allow` and the full `contracts` list (copy the preset's from `index.json`). |
| A note on every message  | `"settings": { "shadcn": { "ui": ["@ctrl-k/lapis", "@ctrl-k/lapis-react"], "note": "See DESIGN.md" } }` |
| More component imports   | Add prefixes to `settings.shadcn.ui`.                                                                |
| Allow `@ctrl-k/lapis-react` | `"no-restricted-imports": "off"`.                                                                 |

Oxlint replaces a rule's options when you configure it again; in `overrides` a severity-only entry (`"shadcn/no-restyle": "warn"`) also drops the options. Always repeat the options (`allow`, `contracts`) with the new severity.

The `lapis` plugin can be used on its own: `"jsPlugins": ["@ctrl-k/lapis-oxlint-config/plugin"]`. It uses the ESLint rule API, so it also loads in ESLint.

Type-aware rules (`oxlint --type-aware`, needs `oxlint-tsgolint`) are not enabled.

## Test

```sh
pnpm --filter @ctrl-k/lapis-oxlint-config test
```
