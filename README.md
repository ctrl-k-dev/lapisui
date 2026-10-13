# Lapis

A lightweight design system focused on clarity, accessibility and typography.

## Packages

| Package | Description |
| --- | --- |
| [`@ctrl-k/lapis`](packages/lapis) | Meta package that re-exports everything |
| [`@ctrl-k/lapis-tokens`](packages/tokens) | Design tokens: color, type, spacing, radius, motion |
| [`@ctrl-k/lapis-react`](packages/react) | React components |
| [`@ctrl-k/lapis-fonts`](packages/fonts) | Self-hosted fonts and `@font-face` rules |
| [`apps/docs`](apps/docs) | Documentation site (private) |

## Development

```sh
pnpm install
pnpm dev        # docs site
pnpm build      # build all packages
pnpm typecheck
```

Requires Node 22+ and pnpm 12. All packages are ESM-only and built with Vite in library mode; type declarations are emitted by `tsc` (TypeScript 7).
