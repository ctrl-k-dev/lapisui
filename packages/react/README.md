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

## Dark mode

Three modules handle light, dark and system themes:

| Module | Exports | Notes |
| --- | --- | --- |
| `direction-provider` (`"use client"`) | `DirectionProvider` | Tells Lapis components the text direction. Use it with `dir="rtl"`: `<DirectionProvider direction="rtl">`. |
| `theme-provider` (`"use client"`) | `ThemeProvider`, `useTheme`, `ThemeHtml`, `useHydrated` | Stores the choice in localStorage (`"lapis-theme"`), sets `light`/`dark` on `<html>`, follows the system setting while the choice is `"system"`, syncs across tabs, works in memory when storage is blocked. Server-safe. |
| `theme-script` (server-safe, no JSX) | `ThemeScript`, `themeScript`, `getThemeScript`, `ThemeOptions`, `Theme`, `ResolvedTheme` | The inline script that sets the class before first paint. A fixed string per options, so a CSP can allow it by sha256. |
| `theme-switch` (`"use client"`) | `ThemeSwitch` | Light / dark / system `ToggleGroup`. Takes translated `label` and `labels` only. |

```tsx
// Whole-document SSR (TanStack Start, Next): no suppressHydrationWarning needed
<ThemeProvider>
  <ThemeHtml lang="en">
    <head><ThemeScript /></head>
    <body>{children}</body>
  </ThemeHtml>
</ThemeProvider>
```

React 19 logs a hydration mismatch for any attribute the script adds to a plain `<html>`; `ThemeHtml` renders the class the script set while hydrating, so the props match. A Vite SPA that mounts into `#root` puts `themeScript` in `index.html` and needs only `ThemeProvider`. Importing `ThemeProvider` doesn't pull in `ThemeSwitch` or `ToggleGroup` (~1.6 kB min+gzip for provider and script). See the docs Theming guide, "Dark mode".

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

The barrel is tree-shakeable, so prefer it (except in some [Next.js](#nextjs) builds). `dist/` mirrors `src/` one ES module per file, every dependency is external, and the package declares `"sideEffects": ["**/*.css"]`. Importing `Button` from the barrel does not pull in `cmdk`, `recharts` or the dialog code. Subpaths give the same bundle; they only skip parsing the barrel, which can help dev servers that don't pre-bundle.

Measured with `pnpm --filter @ctrl-k/lapis-react size` (a consumer bundle of `Button`, minified, React external):

| Import | min | min+gzip |
| --- | --- | --- |
| `@ctrl-k/lapis` | 52.1 kB | 17.2 kB |
| `@ctrl-k/lapis/button` | 52.1 kB | 17.2 kB |
| `@ctrl-k/lapis-react` | 52.1 kB | 17.2 kB |
| `@ctrl-k/lapis-react/button` | 52.1 kB | 17.2 kB |

Almost all of it is Base UI's button internals.

### Next.js

Root imports are fine in Client Components and with Turbopack. The exception is a Server Component built with webpack (`next build --webpack`): a root import there ships almost the whole library. Import from the component's path, or import from the root inside a `"use client"` file.

```tsx
// app/page.tsx, a Server Component
import { Button } from "@ctrl-k/lapis/button"
```

First-load JS (gzipped) of a page with one `Button`, Next.js 16.5.3:

| Page | webpack | Turbopack |
| --- | --- | --- |
| Empty page, for comparison | 173.4 kB | 176.0 kB |
| Server Component, `@ctrl-k/lapis/button` | 178.0 kB | 179.0 kB |
| `"use client"` page, `@ctrl-k/lapis` | 190.1 kB | 191.0 kB |
| Server Component, `@ctrl-k/lapis` | **669.3 kB** | 179.0 kB |

`experimental.optimizePackageImports` does not fix the last row.

In `package.json` `exports`, `./*` maps to `dist/components/*`. Node and bundlers pick the most specific pattern, so `lib/*`, `hooks/*`, `globals.css` and `package.json` keep resolving to their own files. The `components/*` subpath also resolves, but it exists only as the alias the shadcn CLI writes (see `components.json`); don't use it in app code or docs.

## Bundle check

`pnpm --filter @ctrl-k/lapis-react size` installs both packages into a scratch consumer, checks that every public subpath resolves through `exports`, server-renders `Button` from each entry, and bundles each `Button` import. It fails if a path resolves to the wrong file, unrelated modules leak in, or the 20.6 kB min+gzip budget is exceeded. It also bundles `ThemeProvider` (no `ToggleGroup` or `Button` allowed in, 1.9 kB budget), `ThemeSwitch` (30.6 kB), `Meter` (19.1 kB) and `Timestamp` (no Base UI or `Button`, 1.95 kB), and checks that `themeScript` comes out of a minified consumer bundle byte for byte, with the sha256 the theming guide publishes. Run `pnpm build` first.

`pnpm --filter @ctrl-k/lapis size:next` measures the Next.js table above. It packs the packages, installs them into a scratch Next.js app in the temp directory and builds it with both bundlers, in about 30 seconds on an idle laptop. It fails if a page goes over its budget or contains `recharts`. The Server Component with a root import under webpack is only reported; the output says so if it becomes small. CI runs it as its own job.
