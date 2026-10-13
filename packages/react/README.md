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

Most apps install the meta package `@ctrl-k/lapis` and import from its root:

```tsx
import { Button, useForm } from "@ctrl-k/lapis"   // documented import
import { Button } from "@ctrl-k/lapis/button"     // per-component subpath
import { useForm } from "@ctrl-k/lapis/form"
```

If you depend on this package directly, the same shapes work:

```tsx
import { Button } from "@ctrl-k/lapis-react"
import { Button } from "@ctrl-k/lapis-react/button"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
```

The barrel is tree-shakeable, so prefer it. `dist/` mirrors `src/` one ES module per file, every dependency is external, and the package declares `"sideEffects": ["**/*.css"]`. Importing `Button` from the barrel does not pull in `cmdk`, `recharts` or the dialog code. Subpaths give the same bundle; they only skip parsing the barrel, which can help dev servers that don't pre-bundle.

Measured with `pnpm --filter @ctrl-k/lapis-react size` (a consumer bundle of `Button`, minified, React external):

| Import | min | min+gzip |
| --- | --- | --- |
| `@ctrl-k/lapis` | 52.1 kB | 17.2 kB |
| `@ctrl-k/lapis/button` | 52.1 kB | 17.2 kB |
| `@ctrl-k/lapis-react` | 52.1 kB | 17.2 kB |
| `@ctrl-k/lapis-react/button` | 52.1 kB | 17.2 kB |

Almost all of it is Base UI's button internals.

In `package.json` `exports`, `./*` maps to `dist/components/*`. Node and bundlers pick the most specific pattern, so `lib/*`, `hooks/*`, `globals.css` and `package.json` keep resolving to their own files. The `components/*` subpath also resolves, but it exists only as the alias the shadcn CLI writes (see `components.json`); don't use it in app code or docs.

## Bundle check

`pnpm --filter @ctrl-k/lapis-react size` installs both packages into a scratch consumer, checks that every public subpath resolves through `exports`, server-renders `Button` from each entry, and bundles each `Button` import. It fails if a path resolves to the wrong file, unrelated modules leak in, or the 20.6 kB min+gzip budget is exceeded. Run `pnpm build` first.
