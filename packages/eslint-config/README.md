# @ctrl-k/lapis-eslint-config

Shareable ESLint flat config for apps built with [Lapis](../../README.md). It bundles:

- [`@shadcn/lint`](https://github.com/shadcn-ui/lint): design-system rules for Tailwind v4 (`no-restyle`, `no-raw-colors`, `no-arbitrary-values`, `no-inline-styles`, `require-static-classes`)
- `typescript-eslint` recommended rules (not type-aware)
- `eslint-plugin-react-hooks` recommended rules and `eslint-plugin-react-refresh` (Vite)
- Lapis conventions: `gap-*` instead of `space-x/y-*`, the Base UI `render` prop instead of `asChild`, semantic tokens instead of manual `dark:` colors, and imports from `@ctrl-k/lapis` instead of the internal `@ctrl-k/lapis-react`

## Install

```sh
pnpm add -D eslint @ctrl-k/lapis-eslint-config
```

Requires ESLint 9.30 or later and Node.js 20.19 or later.

## Use

```js
// eslint.config.js
import { lapis } from "@ctrl-k/lapis-eslint-config"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores(["dist/**"]),
  lapis({ files: ["src/**/*.{ts,tsx}"] }),
])
```

`import config from "@ctrl-k/lapis-eslint-config"` also exposes `config.configs.recommended`, which is `lapis()` with the defaults.

## Options

| Option                | Default                | What it does                                                                            |
| --------------------- | ---------------------- | --------------------------------------------------------------------------------------- |
| `files`               | all JS/TS source files | Globs the config applies to.                                                            |
| `ignores`             | `[]`                   | Extra global ignores.                                                                   |
| `severity`            | `"error"`              | Severity of the design-system rules. Use `"warn"` while adopting.                       |
| `componentDirs`       | `[]`                   | Directories with your own wrapper components. Restyle rules are off there.              |
| `contracts`           | `[]`                   | Extra `shadcn/no-restyle` contracts, for example `{ pattern: "^Badge$", allow: ["typography"] }`. |
| `restrictDeepImports` | `true`                 | Forbid `@ctrl-k/lapis-react` imports.                                                   |
| `ui`                  | `[]`                   | More import prefixes to treat as design-system components.                              |
| `note`                | none                   | Text appended to every `@shadcn/lint` message, such as a link to your design rules.     |
| `react`, `typescript` | `true`                 | Turn the React or TypeScript rule sets off.                                             |

`lapisContracts` and `lapisSyntaxRestrictions` are exported so you can reuse them in your own rule entries. ESLint keeps only the last `no-restricted-syntax` entry per file, so spread `lapisSyntaxRestrictions` into yours if you set that rule.

## Test

```sh
pnpm --filter @ctrl-k/lapis-eslint-config test
```
