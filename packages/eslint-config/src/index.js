// @ts-check
import { plugin as shadcn } from "@shadcn/lint"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import globals from "globals"
import tseslint from "typescript-eslint"

/** Import prefixes that resolve to Lapis components. */
export const LAPIS_UI = ["@ctrl-k/lapis", "@ctrl-k/lapis-react"]

const SOURCE_FILES = ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"]

const DARK_COLOR =
  "(^|\\s)dark:(bg|text|border|ring|outline|fill|stroke|from|via|to|divide|shadow|placeholder|decoration|accent|caret)-"
const SPACE = "(^|\\s)-?space-[xy]-"

const SPACE_MESSAGE = "Use `flex flex-col gap-*` (or `grid gap-*`) instead of `space-x-*` / `space-y-*`."
const DARK_MESSAGE =
  "Lapis semantic tokens already switch in dark mode. Use a token (bg-background, text-muted-foreground, ...) instead of a manual `dark:` color."

/** Where class strings live: `className`/`class` attributes and class helpers. */
const CLASS_CONTEXT =
  ":matches(JSXAttribute[name.name=/^(className|class)$/], CallExpression[callee.name=/^(cn|cx|clsx|cva|tv|twMerge|twJoin|classNames)$/])"

/** `no-restricted-syntax` entries for a class pattern, in string literals and template parts. */
function classRestriction(pattern, message) {
  return [
    { selector: `${CLASS_CONTEXT} Literal[value=/${pattern}/]`, message },
    { selector: `${CLASS_CONTEXT} TemplateElement[value.raw=/${pattern}/]`, message },
  ]
}

/** Restrictions that apply everywhere, including component source. */
const baseRestrictions = [
  {
    selector: "JSXAttribute[name.name='asChild']",
    message:
      "Lapis is built on Base UI: compose with the `render` prop (render={<a href=\"/\" />}) instead of `asChild`.",
  },
  ...classRestriction(SPACE, SPACE_MESSAGE),
]

/**
 * Lapis conventions that @shadcn/lint does not cover, expressed as
 * `no-restricted-syntax` selectors. They only look at class strings
 * (`className`, `cn()`, `cva()`, ...). ESLint keeps only the last
 * `no-restricted-syntax` entry per file, so spread these into your own
 * list if you configure that rule yourself.
 */
export const lapisSyntaxRestrictions = [...baseRestrictions, ...classRestriction(DARK_COLOR, DARK_MESSAGE)]

/**
 * `shadcn/no-restyle` contracts for Lapis parts that are meant to be
 * adjusted by the caller. Everything else keeps `allow: ["layout"]`.
 */
export const lapisContracts = [
  // Section slots are flex/grid containers: callers set their gap and padding.
  {
    pattern:
      "^(Card(Header|Content|Footer)|Field(Group|Set)?|Collapsible(Content)?|(Dialog|Sheet|Drawer|AlertDialog)(Header|Footer)|Empty(Header|Content))$",
    allow: ["layout", "spacing"],
  },
  // Table cells carry data: alignment, numeric/monospace type and density vary per column.
  { pattern: "^Table(Head|Cell)$", allow: ["layout", "spacing", "typography"] },
  // Skeleton is a placeholder whose size and shape mirror the content it stands in for.
  { pattern: "^Skeleton$", allow: ["layout", "shape"] },
]

/**
 * Build the Lapis flat config.
 *
 * @param {import("./index.d.ts").LapisOptions} [options]
 * @returns {import("eslint").Linter.Config[]}
 */
export function lapis(options = {}) {
  const {
    files = SOURCE_FILES,
    ignores = [],
    react = true,
    typescript = true,
    severity = "error",
    componentDirs = [],
    restrictDeepImports = true,
    ui = [],
    contracts = [],
    note,
  } = options

  /** @type {import("eslint").Linter.Config[]} */
  const configs = []

  if (ignores.length) configs.push({ name: "lapis/ignores", ignores })

  if (typescript) {
    configs.push(
      ...tseslint.configs.recommended.map((config) => ({
        ...config,
        files: config.files ?? files,
      })),
    )
  } else {
    configs.push({
      name: "lapis/parser",
      files,
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    })
  }

  if (react) {
    configs.push({
      name: "lapis/react",
      files,
      languageOptions: {
        ecmaVersion: "latest",
        globals: globals.browser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      plugins: {
        "react-hooks": reactHooks,
        "react-refresh": reactRefresh,
      },
      rules: {
        ...reactHooks.configs.flat.recommended.rules,
        ...reactRefresh.configs.vite.rules,
      },
    })
  }

  configs.push({
    name: "lapis/design-system",
    files,
    plugins: { shadcn },
    settings: {
      shadcn: {
        ui: [...LAPIS_UI, ...ui],
        ...(note ? { note } : {}),
      },
    },
    rules: {
      "shadcn/no-restyle": [
        severity,
        { allow: ["layout"], contracts: [...lapisContracts, ...contracts] },
      ],
      "shadcn/no-raw-colors": severity,
      "shadcn/no-arbitrary-values": [severity, { allow: ["layout"] }],
      "shadcn/no-inline-styles": severity,
      "shadcn/require-static-classes": severity,
      "no-restricted-syntax": [severity, ...lapisSyntaxRestrictions],
      ...(restrictDeepImports
        ? {
            "no-restricted-imports": [
              severity,
              {
                patterns: [
                  {
                    group: ["@ctrl-k/lapis-react", "@ctrl-k/lapis-react/*"],
                    message:
                      "Import from `@ctrl-k/lapis` (or `@ctrl-k/lapis/<component>`). `@ctrl-k/lapis-react` is an internal package.",
                  },
                ],
              },
            ],
          }
        : {}),
    },
  })

  if (componentDirs.length) {
    configs.push({
      name: "lapis/component-dirs",
      files: componentDirs,
      rules: {
        "shadcn/no-restyle": "off",
        "shadcn/no-arbitrary-values": "off",
        "shadcn/require-static-classes": "off",
        // Components may tune token opacity per theme (dark:bg-input/30).
        "no-restricted-syntax": [severity, ...baseRestrictions],
        ...(react ? { "react-refresh/only-export-components": "off" } : {}),
      },
    })
  }

  return configs
}

const recommended = lapis()

export default {
  configs: { recommended },
  lapis,
}
