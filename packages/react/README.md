# @ctrl-k/lapis-react

React components for Lapis, built on Base UI and styled with Tailwind CSS v4.

## Install

```sh
pnpm add @ctrl-k/lapis-react react react-dom tailwindcss
```

`react`, `react-dom` and `tailwindcss` are peer dependencies. Everything else (`@base-ui/react`, `lucide-react`, `cmdk`, `recharts`, `class-variance-authority`) is a regular dependency, so your package manager installs and dedupes it for you.

## CSS setup

Components ship Tailwind class names, not compiled CSS. Import the stylesheet from your app's main CSS file so Tailwind scans the package and generates the classes:

```css
@import "@ctrl-k/lapis-react/globals.css";
```

## Imports

```tsx
import { Button } from "@ctrl-k/lapis-react"                    // barrel
import { Button } from "@ctrl-k/lapis-react/components/button"  // per-component subpath
import { cn } from "@ctrl-k/lapis-react/lib/utils"
```

Both forms tree-shake. `dist/` mirrors `src/` one ES module per file, every dependency is external, and the package declares `"sideEffects": ["**/*.css"]`. Importing `Button` from the barrel does not pull in `cmdk`, `recharts` or the dialog code. Subpath imports also skip parsing the barrel, which helps dev servers that don't pre-bundle.

## Bundle check

`pnpm --filter @ctrl-k/lapis-react size` bundles `Button` imports against `dist/` and fails if unrelated modules leak in or the size budget is exceeded. Run `pnpm build` first.
