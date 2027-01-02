/**
 * Colours for Code. Lexing gives every run a scope such as `keyword.import`, and
 * a theme says how a scope looks, so changing the theme needs no new lexing.
 */

/** A color, or a color with font settings. A `font_weight` of 600 or more is bold, a lower one normal. */
type CodeSyntaxStyle =
  | string
  | { color?: string | null; font_style?: string | null; font_weight?: number | null };

/**
 * Colors for one mode, in the format of a Zed theme. Any CSS color works, and
 * what Code doesn't use is ignored.
 */
export interface CodeThemeColors {
  name?: string;
  appearance?: string;
  style: {
    /** Background of the block. Falls back to `background`, then to the Lapis background. */
    "editor.background"?: string | null;
    /** Text without a scope of its own. Falls back to `text`, `foreground`, then to the Lapis text color. */
    "editor.foreground"?: string | null;
    background?: string | null;
    text?: string | null;
    foreground?: string | null;
    /** By scope, such as `keyword`, `string` or `function.method`. A scope without a color takes that of its parent. */
    syntax?: Record<string, CodeSyntaxStyle | null>;
    [key: string]: unknown;
  };
}

/** One set of colors for the page's light mode and one for its dark mode. */
export interface CodeTheme {
  light: CodeThemeColors;
  dark: CodeThemeColors;
}

/** How a scope looks. Scopes that look the same share one object. */
export interface ScopeStyle {
  className: string;
  /** Colours for `--code-light` and `--code-dark`. */
  light?: string;
  dark?: string;
}
/** Undefined for a scope in the text colour. */
export type ScopeStyles = (scope: string) => ScopeStyle | undefined;

// ── Lapis ───────────────────────────────────────────────────────────────────

/** The `--syntax-*` tokens, and the scopes they colour. */
const ROLES: [className: string, scopes: string[]][] = [
  ["text-syntax-comment", ["comment", "hint"]],
  ["text-syntax-punctuation", ["punctuation", "operator", "keyword.operator"]],
  ["text-syntax-keyword", ["keyword", "preproc", "tag", "title"]],
  ["text-syntax-string", ["string", "text.literal", "link_uri", "diff.plus"]],
  ["text-syntax-function", ["function", "constructor", "type", "namespace", "selector", "link_text"]],
  ["text-syntax-property", ["property", "attribute", "label", "variable.parameter"]],
  ["text-syntax-constant", ["constant", "boolean", "number", "enum", "variant", "variable.special", "diff.minus"]],
];
const LAPIS = Object.fromEntries(
  ROLES.flatMap(([className, scopes]) => {
    const style: ScopeStyle = { className };
    return scopes.map((scope) => [scope, style]);
  }),
);
/** The colours of a scope or of its nearest parent, `keyword` for `keyword.import`. */
export const lapisStyles: ScopeStyles = (scope) => {
  for (let name = scope; ; name = name.slice(0, name.lastIndexOf("."))) {
    if (Object.hasOwn(LAPIS, name)) return LAPIS[name];
    if (!name.includes(".")) return undefined;
  }
};

// ── Custom themes ───────────────────────────────────────────────────────────

const backgroundOf = ({ style }: CodeThemeColors) => style["editor.background"] ?? style.background ?? undefined;
const foregroundOf = ({ style }: CodeThemeColors) =>
  style["editor.foreground"] ?? style.text ?? style.foreground ?? undefined;

/** Background and text of both modes. */
export function surfaceOf({ light, dark }: CodeTheme) {
  return {
    light: { background: backgroundOf(light), foreground: foregroundOf(light) },
    dark: { background: backgroundOf(dark), foreground: foregroundOf(dark) },
  };
}

interface FontAndColor {
  color?: string | null;
  italic: boolean;
  bold: boolean;
}

/** One scope of a theme, with the nearest font settings and the nearest colour, as the package resolves it. */
function settingsOf(theme: CodeThemeColors, scope: string): FontAndColor {
  const syntax = theme.style.syntax ?? {};
  if (scope === "emphasis.strong.italic" && syntax[scope] == null) {
    const strong = settingsOf(theme, "emphasis.strong");
    const emphasis = settingsOf(theme, "emphasis");
    return { color: strong.color ?? emphasis.color, italic: emphasis.italic, bold: strong.bold };
  }
  let font: Exclude<CodeSyntaxStyle, string> | undefined;
  let color: string | null | undefined;
  for (let name = scope; name && color == null; name = name.slice(0, Math.max(0, name.lastIndexOf(".")))) {
    const value = Object.hasOwn(syntax, name) ? syntax[name] : undefined;
    if (typeof value === "string") color = value;
    else if (value) {
      font ??= value;
      color = value.color;
    }
  }
  return { color, italic: font?.font_style === "italic", bold: (font?.font_weight ?? 0) >= 600 };
}

/** By the light colours, then by the dark ones, as an app may well write `theme={{ light, dark }}` in place. */
const resolved = new WeakMap<CodeThemeColors, WeakMap<CodeThemeColors, ScopeStyles>>();

/** The theme's styles. The same two sets of colours always give the same function and the same style objects. */
export function stylesOf({ light, dark }: CodeTheme): ScopeStyles {
  let byDark = resolved.get(light);
  if (!byDark) resolved.set(light, (byDark = new WeakMap()));
  let styles = byDark.get(dark);
  if (!styles) byDark.set(dark, (styles = resolve(light, dark)));
  return styles;
}

function resolve(lightTheme: CodeThemeColors, darkTheme: CodeThemeColors): ScopeStyles {
  const byScope = new Map<string, ScopeStyle | undefined>();
  const shared = new Map<string, ScopeStyle>();
  const styleOf = (scope: string): ScopeStyle | undefined => {
    const light = settingsOf(lightTheme, scope);
    const dark = settingsOf(darkTheme, scope);
    const style: ScopeStyle = { className: "" };
    const classes = [];
    if (light.color || dark.color) {
      classes.push("text-(--code-light) dark:text-(--code-dark)");
      // Code sets this to the text colour of the mode.
      style.light = light.color || "var(--foreground)";
      style.dark = dark.color || "var(--foreground)";
    }
    if (light.bold) classes.push("font-bold");
    if (light.bold !== dark.bold) classes.push(dark.bold ? "dark:font-bold" : "dark:font-normal");
    if (light.italic) classes.push("italic");
    if (light.italic !== dark.italic) classes.push(dark.italic ? "dark:italic" : "dark:not-italic");
    if (classes.length === 0) return undefined;
    style.className = classes.join(" ");
    const key = [style.className, style.light, style.dark].join("|");
    const same = shared.get(key);
    if (!same) shared.set(key, style);
    return same ?? style;
  };
  return (scope) => {
    if (!byScope.has(scope)) byScope.set(scope, styleOf(scope));
    return byScope.get(scope);
  };
}
