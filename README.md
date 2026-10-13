# Lapis

A lightweight design system focused on clarity, accessibility and typography.

## Packages

| Package | Description |
| --- | --- |
| [`@ctrl-k/lapis`](packages/lapis) | Meta package that re-exports everything |
| [`@ctrl-k/lapis-tokens`](packages/tokens) | Design tokens: color, type, spacing, radius, motion |
| [`@ctrl-k/lapis-react`](packages/react) | React components (shadcn/ui `base-nova` on Base UI) and Tailwind v4 `globals.css` |
| [`@ctrl-k/lapis-fonts`](packages/fonts) | Self-hosted fonts (Inter, JetBrains Mono via Fontsource) |
| [`apps/docs`](apps/docs) | Documentation site (private) |

## Development

```sh
pnpm install
pnpm dev        # docs site
pnpm build      # build all packages
pnpm typecheck
```

Requires Node 22+ and pnpm 12. All packages are ESM-only and built with Vite in library mode; type declarations are emitted by `tsc` (TypeScript 7).

Add a shadcn component to the library with:

```sh
cd packages/react && pnpm dlx shadcn@latest add <component> -y
```

then re-export it from `packages/react/src/index.ts`. Apps import `@ctrl-k/lapis/globals.css` and compile Tailwind themselves (`@tailwindcss/vite`).

## Testing

```sh
pnpm test                                      # everything: tokens, react unit, docs e2e
pnpm test:unit                                 # tokens contrast + react component tests (vitest, jsdom)
pnpm --filter @ctrl-k/lapis-docs test:e2e      # screenshots + axe + docs smoke (Playwright, chromium)
pnpm --filter @ctrl-k/lapis-docs test:a11y     # WCAG 2.0/2.1/2.2 A+AA axe scan only
pnpm --filter @ctrl-k/lapis-docs test:e2e:update   # regenerate screenshot baselines
```

- Visual tests render every `{slug, scenarioId}` from `apps/docs/scenarios.json` at `/preview/:slug/:scenarioId` in light and dark, and diff against `apps/docs/e2e/__screenshots__/` (committed).
- Baselines have no platform suffix, so macOS and Linux CI share them. They were generated on macOS; font anti-aliasing differs by OS, so regenerate on Linux if CI diffs appear, e.g. `docker run --rm -v "$PWD":/w -w /w mcr.microsoft.com/playwright:v1.64.0-noble sh -c "corepack enable && pnpm i --frozen-lockfile && pnpm --filter @ctrl-k/lapis-docs test:e2e:update"`.
- jsdom unit tests skip `color-contrast` (no layout); contrast is covered by the tokens test and the browser axe scan.
