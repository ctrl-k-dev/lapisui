# @ctrl-k/lapis-react

React components for Lapis, built on Base UI and styled with Tailwind CSS v4.

## Install

```sh
pnpm add @ctrl-k/lapis-react react react-dom tailwindcss
```

`react`, `react-dom` and `tailwindcss` are peer dependencies. Everything else (`@base-ui/react`, `lucide-react`, `cmdk`, `class-variance-authority` and others) is a regular dependency, so your package manager installs and dedupes it for you.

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

`lib/chart/*` is private: import the charts and their types from the barrel or `components/*`.

The barrel is tree-shakeable, so prefer it. `dist/` mirrors `src/` one ES module per file, every dependency is external, and the package declares `"sideEffects": ["**/*.css"]`. Importing `Button` from the barrel does not pull in `cmdk`, the charts or the dialog code. Subpaths give the same bundle; they only skip parsing the barrel, which can help dev servers that don't pre-bundle.

Measured with `pnpm --filter @ctrl-k/lapis-react size` (a consumer bundle of `Button`, minified, React external):

| Import | min | min+gzip |
| --- | --- | --- |
| `@ctrl-k/lapis` | 59.9 kB | 20.1 kB |
| `@ctrl-k/lapis/button` | 59.8 kB | 19.8 kB |
| `@ctrl-k/lapis-react` | 59.9 kB | 20.1 kB |
| `@ctrl-k/lapis-react/button` | 59.8 kB | 19.8 kB |

Most of it is Base UI's button internals. The tooltip of icon-only controls is not in these numbers: it is a separate chunk of about 30 kB min+gzip, loaded when one is first hovered or focused.

In `package.json` `exports`, `./*` maps to `dist/components/*`. Node and bundlers pick the most specific pattern, so `lib/*`, `hooks/*`, `globals.css` and `package.json` keep resolving to their own files. The `components/*` subpath also resolves, but it exists only as the alias the shadcn CLI writes (see `components.json`); don't use it in app code or docs.

## Bundle check

`pnpm --filter @ctrl-k/lapis-react size` installs both packages into a scratch consumer, checks that every public subpath resolves through `exports`, server-renders `Button` from each entry, and bundles each `Button` import. It fails if a path resolves to the wrong file, unrelated modules leak in, or the 20.6 kB min+gzip budget is exceeded. It also bundles `ThemeProvider` (no `ToggleGroup` or `Button` allowed in, 1.9 kB budget), `ThemeSwitch` (30.6 kB), `Meter` (19.1 kB), `Timestamp` (no Base UI or `Button`, 1.95 kB), `useCopy` (no `Button` or icons, 0.6 kB), `CopyButton` (27.2 kB) and `CopyField` (31.7 kB), and checks that `themeScript` comes out of a minified consumer bundle byte for byte, with the sha256 the theming guide publishes. Sizes count what an import loads up front; lazy chunks are listed under each case. Run `pnpm build` first.
