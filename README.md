# Lapis

A lightweight design system focused on clarity, accessibility and typography.

> **License:** none yet. The source is public to read, but all rights are reserved until a license is added.

## Packages

| Package | Description |
| --- | --- |
| [`@ctrl-k/lapis`](packages/lapis) | Meta package that re-exports everything |
| [`@ctrl-k/lapis-tokens`](packages/tokens) | Design tokens: color, type, spacing, radius, motion |
| [`@ctrl-k/lapis-react`](packages/react) | React components (shadcn/ui `base-nova` on Base UI) and Tailwind v4 `globals.css` |
| [`@ctrl-k/lapis-fonts`](packages/fonts) | Self-hosted fonts (Inter, JetBrains Mono via Fontsource) |
| [`@ctrl-k/lapis-mcp`](packages/mcp) | MCP server for coding agents: component docs, guides, tokens, usage rules and `review_code` |
| [`apps/docs`](apps/docs) | Documentation site (private) |

## Usage

In an app with React 19 and React DOM 19, install Lapis and Tailwind CSS v4:

```sh
pnpm add @ctrl-k/lapis
pnpm add -D tailwindcss@^4 @tailwindcss/vite@^4
```

Add `tailwindcss()` from `@tailwindcss/vite` to your Vite plugins, then import
the stylesheet once at your app entry point:

```tsx
import "@ctrl-k/lapis/globals.css"
import { Button, useForm } from "@ctrl-k/lapis"
```

Import from the package root: the barrel is tree-shakeable (importing `Button` adds about 20 kB min+gzip, most of it Base UI's button). Per-component subpaths are supported aliases and produce the same bundle:

```tsx
import { Button } from "@ctrl-k/lapis/button"
import { Button } from "@ctrl-k/lapis-react/button"
```

`packages/lapis` generates its subpath modules from `packages/react/src/components` at build time. The `components/` segment inside `packages/react` is the shadcn CLI alias; keep it out of docs and examples. See [`packages/react/README.md`](packages/react/README.md#imports) for the measured sizes.

## Experimental A2UI integration

`@ctrl-k/lapis/a2ui` renders the Lapis A2UI profile and can bind an agent surface to data your app already displays. Use `@ctrl-k/lapis/a2ui-chart` if your app wants to render authorized chart results. See the [integration examples](docs/design/a2ui.md#integrate-the-experimental-profile) and run the docs app at `/experiments/a2ui` for the workbench.

## MCP server for agents

`@ctrl-k/lapis-mcp` serves the docs to coding agents over the Model Context Protocol: `list_components`, `get_component` (usage, props, a11y notes and ready-to-paste scenario code), `search`, `get_article`, `get_tokens` and `review_code`, which runs the Oxlint preset plus TSX composition and accessibility checks and returns findings with a score. Add it with `claude mcp add lapis -- npx -y @ctrl-k/lapis-mcp`; this repo's `.mcp.json` points agents at the local build (`pnpm build` first). Its knowledge base, `packages/mcp/data/index.json`, is generated from the docs registry and pages by the docs build (or `pnpm --filter @ctrl-k/lapis-docs mcp-index`) and committed. See [`packages/mcp/README.md`](packages/mcp/README.md) and the docs guide "MCP for agents".

## Development

```sh
mise install    # Node and pnpm at the versions pinned in mise.toml
pnpm install
pnpm dev        # docs site
pnpm build      # build all packages
pnpm typecheck
pnpm lint       # Oxlint with @ctrl-k/lapis-oxlint-config (also: pnpm lint:fix)
```

`pnpm lint` runs [Oxlint](https://oxc.rs/docs/guide/usage/linter) with the shareable preset in `packages/oxlint-config` (`@shadcn/lint` design-system rules plus Lapis conventions) over the library and docs sources, configured in `.oxlintrc.json`; apps can use the same preset, see the docs Linting guide. For findings in VS Code, install the recommended Oxc extension (`oxc.oxc-vscode`).

Tool versions (Node, pnpm) are pinned in [`mise.toml`](mise.toml); install [mise](https://mise.jdx.dev) and run `mise install`, and CI uses the same file. All packages are ESM-only and built with Vite in library mode; type declarations are emitted by `tsc` (TypeScript 7).

Add a shadcn component to the library with:

```sh
cd packages/react && pnpm dlx shadcn@latest add <component> -y
```

then re-export it from `packages/react/src/index.ts`. Apps import `@ctrl-k/lapis/globals.css` and compile Tailwind themselves (`@tailwindcss/vite`).

## Releasing

All packages share one version. To release, open a PR that sets the new version in every `packages/*/package.json`, then run `pnpm --filter @ctrl-k/lapis-docs mcp-index` and commit the updated `packages/mcp/data/index.json`. When the PR is merged and CI passes on `main`, the `Release` workflow (`.github/workflows/release.yml`) publishes the packages to npm and pushes the tag `v<version>`. If it fails partway, rerun it: it skips packages that are already on npm.

There is no npm token to store or rotate. Each package has a [trusted publisher](https://docs.npmjs.com/trusted-publishers) on npm that names this repository and `release.yml`. A new package needs its first version published by hand, and then its own trusted publisher:

```sh
npx npm@11 trust github <package> --file release.yml --repo ctrl-k-dev/lapisui --allow-publish
```

## Testing

```sh
pnpm test                                      # everything: tokens, react unit, docs e2e (chromium)
pnpm test:unit                                 # tokens contrast + react component tests (vitest, jsdom)
pnpm --filter @ctrl-k/lapis-docs test:e2e      # all docs e2e: screenshots + axe + contrast + mobile + docs smoke (Playwright, chromium; theming and callouts also in firefox)
pnpm --filter @ctrl-k/lapis-docs test:visual   # screenshots only (tests tagged @visual), in the Playwright Linux container
pnpm --filter @ctrl-k/lapis-docs test:e2e:audits   # everything except screenshots, chromium (what the CI e2e job runs)
pnpm --filter @ctrl-k/lapis-docs test:e2e:firefox  # the theming and callout specs in firefox (CI job "e2e (firefox)")
pnpm --filter @ctrl-k/lapis-docs test:a11y     # WCAG 2.0/2.1/2.2 A+AA axe scan only
pnpm --filter @ctrl-k/lapis-docs test:contrast # WCAG contrast at rest, hover and focus (every scenario, both themes)
pnpm --filter @ctrl-k/lapis-docs test:mobile   # overflow, touch targets, overlays, text resize at 320/375
pnpm --filter @ctrl-k/lapis-docs test:visual:update   # rewrite the baselines that changed
```

- Visual tests render every `{slug, scenarioId}` from `apps/docs/scenarios.json` at `/preview/:slug/:scenarioId` in light and dark, at 1280 (`<slug>--<scenario>--<theme>.png`) and at 375 (`<slug>--<scenario>--mobile-<theme>.png`), plus the example pages, and diff against `apps/docs/e2e/__screenshots__/` (committed). Component shots are cropped to the rendered component and any open overlay, plus 16px, so a small change is a large share of the image and doesn't slip under the diff tolerance. All screenshot tests are tagged `@visual`.
- **Screenshots render the same everywhere.** Fonts are drawn differently per OS, so `test:visual` runs Chromium inside the official `mcr.microsoft.com/playwright` Linux container, on a Mac too. It needs a running [Finch](https://runfinch.com), Docker or Podman (`CONTAINER_RUNTIME` picks one). Only the browser is in the container: tests and the docs build run on your machine, and the image version follows the installed `@playwright/test`. Running `playwright test` directly skips the `@visual` tests, so no other browser can write a baseline.
- **Accepting new renders:** run `pnpm --filter @ctrl-k/lapis-docs test:visual:update`, look at the changed PNGs, and commit them with the change that caused them. Add `-g button` to either command to run only matching screenshots; the full set takes about 6 minutes on an M2 Pro.
- **CI only checks.** The `Visual` workflow (`.github/workflows/visual.yml`) compares every screenshot in the same image, in 3 shards, and fails when a render doesn't match its baseline. The job summary lists the changed screenshots, and the `visual-results-<shard>` artifact holds the expected, actual and diff PNGs. When you upgrade `@playwright/test`, change the image tag there too; a step checks that they match.
- Audits: `e2e/contrast.spec.ts` and `e2e/mobile.spec.ts` fail on WCAG thresholds (4.5:1 text, 3:1 large text/UI/focus indicators; no horizontal overflow; touch targets >= 24px). For the full report, including passing measurements, disabled controls and < 44px warnings, start a dev server and run the audit script, which writes a gitignored JSON report next to it:
  ```sh
  pnpm --filter @ctrl-k/lapis-docs exec vite --port 4207 --strictPort &   # 4208 for the mobile audit
  node apps/docs/scripts/audit-contrast.mjs   # -> apps/docs/contrast-audit.json (+ markdown table on stdout)
  node apps/docs/scripts/audit-mobile.mjs     # -> apps/docs/mobile-audit.json
  ```
  Both import the shared checks from `apps/docs/e2e/lib/` (Node >= 22.18 type stripping).
- Theming: `e2e/theme.spec.ts` server-renders a whole document with `react-dom/server` (`e2e/theme-ssr/`), hydrates it with React's development build and checks the first paint (before any module script runs), live system changes, reloads, cross-tab sync, blocked storage and that the console has no hydration warnings. It runs in Chromium and Firefox; the `firefox` project runs only this file and `e2e/callout.spec.ts`. Install the browser with `pnpm --filter @ctrl-k/lapis-docs exec playwright install firefox`. If that Firefox build won't start on your machine, point `PLAYWRIGHT_FIREFOX_PATH` at another Playwright Firefox executable.
- jsdom unit tests skip `color-contrast` (no layout); contrast is covered by the tokens test and the browser axe scan.
