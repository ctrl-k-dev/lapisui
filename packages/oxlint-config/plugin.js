// @ts-check
/**
 * Lapis conventions that @shadcn/lint does not cover, as an Oxlint JS plugin
 * (ESLint-compatible rule API, so it also loads in ESLint).
 *
 * The class rules only look at class strings: `className`/`class` attributes
 * and class helpers (`cn`, `cva`, `clsx`, ...), in string literals and
 * template literal parts. Prose that happens to mention `space-y-4` is fine.
 */

/** Where class strings live. */
const CLASS_CONTEXT =
  ":matches(JSXAttribute[name.name=/^(className|class)$/], CallExpression[callee.name=/^(cn|cx|clsx|cva|tv|twMerge|twJoin|classNames)$/])"

const SPACE = /(^|\s)-?space-[xy]-/
const DARK_COLOR =
  /(^|\s)dark:(bg|text|border|ring|outline|fill|stroke|from|via|to|divide|shadow|placeholder|decoration|accent|caret)-/

/**
 * A rule that reports class strings matching `pattern`.
 * @param {RegExp} pattern
 * @param {string} message
 * @param {string} description
 */
function classRule(pattern, message, description) {
  return {
    meta: { type: "suggestion", docs: { description }, messages: { found: message }, schema: [] },
    /** @param {any} context */
    create(context) {
      /** @param {any} node @param {unknown} text */
      const check = (node, text) => {
        if (typeof text === "string" && pattern.test(text)) context.report({ node, messageId: "found" })
      }
      return {
        /** @param {any} node */
        [`${CLASS_CONTEXT} Literal`]: (node) => check(node, node.value),
        /** @param {any} node */
        [`${CLASS_CONTEXT} TemplateElement`]: (node) => check(node, node.value.raw),
      }
    },
  }
}

const plugin = {
  meta: { name: "lapis" },
  rules: {
    "no-as-child": {
      meta: {
        type: "suggestion",
        docs: { description: "Compose Base UI parts with the `render` prop instead of `asChild`." },
        messages: {
          found:
            'Lapis is built on Base UI: compose with the `render` prop (render={<a href="/" />}) instead of `asChild`.',
        },
        schema: [],
      },
      /** @param {any} context */
      create(context) {
        return {
          /** @param {any} node */
          "JSXAttribute[name.name='asChild']": (node) => context.report({ node, messageId: "found" }),
        }
      },
    },
    "no-space-utilities": classRule(
      SPACE,
      "Use `flex flex-col gap-*` (or `grid gap-*`) instead of `space-x-*` / `space-y-*`.",
      "Use `gap-*` instead of `space-x-*` / `space-y-*`.",
    ),
    "no-dark-colors": classRule(
      DARK_COLOR,
      "Lapis semantic tokens already switch in dark mode. Use a token (bg-background, text-muted-foreground, ...) instead of a manual `dark:` color.",
      "Use semantic tokens instead of manual `dark:` colors.",
    ),
  },
}

export default plugin
