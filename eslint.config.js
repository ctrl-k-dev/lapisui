// @ts-check
import { lapis } from "@ctrl-k/lapis-eslint-config"
import { defineConfig, globalIgnores } from "eslint/config"

const DOCS = "apps/docs/src/**/*.{ts,tsx}"

export default defineConfig([
  globalIgnores([
    "**/dist/**",
    "**/node_modules/**",
    "**/test-results/**",
    "**/playwright-report/**",
    "apps/docs/e2e/__screenshots__/**",
    "apps/docs/scenarios.json",
    // Generated per-component re-exports (packages/lapis/scripts/generate-entries.mjs).
    "packages/lapis/src/components/**",
    // Vendored agent skills (examples, not product code).
    ".agents/**",
    // Lint fixtures contain violations on purpose.
    "packages/eslint-config/test/fixtures/**",
    // Only the library and docs sources are linted as TypeScript.
    "**/*.{ts,tsx,mts,cts}",
    "!packages/react/src/**",
    "!apps/docs/src/**",
  ]),
  // Design-system rules + TypeScript + React for the component library and the docs app.
  lapis({
    files: ["packages/react/src/**/*.{ts,tsx}", DOCS],
    // The library defines the components, so restyling rules are off inside it.
    componentDirs: ["packages/react/src/components/**"],
    // The docs app is part of the monorepo and imports @ctrl-k/lapis-react directly.
    restrictDeepImports: false,
  }),
  {
    name: "lapis-repo/chart",
    files: ["packages/react/src/components/chart.tsx"],
    // Upstream shadcn chart: series colors are runtime config, injected as CSS variables.
    rules: { "shadcn/no-inline-styles": "off" },
  },
  {
    name: "lapis-repo/docs-registry",
    files: ["apps/docs/src/registry/**", "apps/docs/src/router.tsx"],
    // Registry entries export metadata next to demos; HMR full-reloads them, which is fine.
    rules: { "react-refresh/only-export-components": "off" },
  },
  {
    name: "lapis-repo/docs-adoption",
    files: [DOCS],
    // Adopted after the docs app was written: existing findings are warnings until cleared.
    // Flip to "error" (or drop this block) once `pnpm lint` reports none.
    rules: {
      "shadcn/no-restyle": "warn",
      "shadcn/no-inline-styles": "warn",
      "shadcn/no-arbitrary-values": "warn",
      "shadcn/require-static-classes": "warn",
    },
  },
  {
    name: "lapis-repo/docs-token-pages",
    files: [
      "apps/docs/src/pages/colors.tsx",
      "apps/docs/src/pages/typography.tsx",
      "apps/docs/src/pages/foundations/**",
    ],
    // These pages render the raw token values themselves (swatches, type scale, easing curves).
    rules: { "shadcn/no-inline-styles": "off", "shadcn/no-arbitrary-values": "off" },
  },
])
