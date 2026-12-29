/**
 * The render pipeline for one visible LogViewer line:
 *
 *   text -> ANSI runs -> highlight rules + syntax spans -> merged render runs
 *
 * Priority where styles overlap: highlight rule, then ANSI, then syntax.
 * Search matches are not part of this; they are painted separately.
 * Class names are written out in full so Tailwind can see them.
 */
import {
  ANSI_BOLD,
  ANSI_DIM,
  ANSI_INVERSE,
  ANSI_ITALIC,
  ANSI_UNDERLINE,
  ansiCssColor,
  snapAnsiColor,
  stripAnsi,
  tokenizeAnsi,
  type AnsiMode,
  type AnsiRun,
} from "@ctrl-k/lapis-react/lib/log-ansi";
import { syntaxSpans, type SyntaxKind } from "@ctrl-k/lapis-react/lib/log-syntax";

/** A highlight rule: a literal string or a RegExp, and how to paint matches. */
export interface HighlightRule {
  match: string | RegExp;
  /** Categorical tone 1–5 (rendered through `data-tone`). */
  tone?: 1 | 2 | 3 | 4 | 5;
  /** Extra classes. Must not change the text width (no padding, margin or size). */
  className?: string;
}

/** What the tokenizer needs to know. */
export interface TokenizeOptions {
  /** Default `"theme"`. */
  ansi?: AnsiMode;
  /** Opt-in pattern colouring (design doc 6.6). Default `false`. */
  syntax?: boolean;
  highlights?: readonly HighlightRule[];
}

/** One span of a rendered line. */
export interface RenderRun {
  text: string;
  className?: string;
  /** Categorical tone; render with `data-tone` and `text-log-tone`. */
  tone?: 1 | 2 | 3 | 4 | 5;
  /** Exact colours, only in `ansi="raw"` mode. */
  style?: { color?: string; backgroundColor?: string };
}

const FG = [
  "",
  "text-log-ansi-black",
  "text-log-ansi-red",
  "text-log-ansi-green",
  "text-log-ansi-yellow",
  "text-log-ansi-blue",
  "text-log-ansi-magenta",
  "text-log-ansi-cyan",
  "text-log-ansi-white",
  "text-log-ansi-bright-black",
  "text-log-ansi-bright-red",
  "text-log-ansi-bright-green",
  "text-log-ansi-bright-yellow",
  "text-log-ansi-bright-blue",
  "text-log-ansi-bright-magenta",
  "text-log-ansi-bright-cyan",
  "text-log-ansi-bright-white",
];
const BG = [
  "",
  "bg-log-ansi-black",
  "bg-log-ansi-red",
  "bg-log-ansi-green",
  "bg-log-ansi-yellow",
  "bg-log-ansi-blue",
  "bg-log-ansi-magenta",
  "bg-log-ansi-cyan",
  "bg-log-ansi-white",
  "bg-log-ansi-bright-black",
  "bg-log-ansi-bright-red",
  "bg-log-ansi-bright-green",
  "bg-log-ansi-bright-yellow",
  "bg-log-ansi-bright-blue",
  "bg-log-ansi-bright-magenta",
  "bg-log-ansi-bright-cyan",
  "bg-log-ansi-bright-white",
];

interface Style {
  className?: string;
  tone?: 1 | 2 | 3 | 4 | 5;
  style?: RenderRun["style"];
}

function join(a: string | undefined, b: string | undefined): string | undefined {
  return a && b ? `${a} ${b}` : a || b;
}

/** Classes and inline style for one ANSI run, or `undefined` for the default style. */
function ansiStyle(run: AnsiRun, mode: AnsiMode): Style | undefined {
  let { fg, bg } = run;
  const f = run.flags;
  if (fg === 0 && bg === 0 && f === 0) return undefined;
  let cls = "";
  let style: RenderRun["style"];
  const inverse = (f & ANSI_INVERSE) !== 0;
  if (inverse) {
    const t = fg;
    fg = bg;
    bg = t;
  }
  if (mode === "raw") {
    const color = fg ? ansiCssColor(fg, "raw") : inverse ? "var(--log-background)" : undefined;
    const back = bg ? ansiCssColor(bg, "raw") : inverse ? "var(--log-foreground)" : undefined;
    if (color || back) {
      style = {};
      if (color) style.color = color;
      if (back) style.backgroundColor = back;
    }
  } else {
    // Text on a fill is always the log background colour: every ANSI colour
    // reaches 4.5:1 against it as text, so it does as a fill too. The
    // sequence's own text colour would not (red on black, white on white).
    if (bg) cls = `text-log-background ${BG[snapAnsiColor(bg)]}`;
    else if (inverse) cls = "text-log-background bg-log-foreground";
    // Coloured dim text keeps its full colour: the tokens have no contrast to spare.
    else if (fg) cls = FG[snapAnsiColor(fg)];
    else if (f & ANSI_DIM) cls = "text-log-muted";
  }
  if (f & ANSI_BOLD) cls = join(cls, "font-semibold") ?? "";
  if (f & ANSI_DIM && mode === "raw") cls = join(cls, "opacity-75") ?? "";
  if (f & ANSI_ITALIC) cls = join(cls, "italic") ?? "";
  if (f & ANSI_UNDERLINE) cls = join(cls, "underline") ?? "";
  return { className: cls || undefined, style };
}

const SYNTAX: Record<SyntaxKind, Style> = {
  error: { className: "text-destructive font-semibold" },
  warn: { className: "text-log-warning font-semibold" },
  muted: { className: "text-log-muted" },
  success: { className: "text-success" },
  link: { className: "text-log-ansi-cyan underline" },
  string: { tone: 4 },
  number: { tone: 3 },
  id: { tone: 1 },
  key: { className: "text-log-muted" },
  method: { className: "font-semibold" },
  "status-error": { className: "text-destructive font-semibold" },
  "status-ok": { className: "text-success" },
};

interface CompiledRule {
  rule: HighlightRule;
  re?: RegExp;
}

function compile(rules: readonly HighlightRule[] | undefined): CompiledRule[] {
  if (!rules) return [];
  const out: CompiledRule[] = [];
  for (const rule of rules) {
    if (typeof rule.match === "string") {
      if (rule.match) out.push({ rule });
    } else {
      const flags = rule.match.flags.includes("g") ? rule.match.flags : `${rule.match.flags}g`;
      out.push({ rule, re: new RegExp(rule.match.source, flags.replace("y", "")) });
    }
  }
  return out;
}

interface Span {
  start: number;
  end: number;
  rule: HighlightRule;
}

function findHighlights(text: string, rules: CompiledRule[]): Span[] {
  const spans: Span[] = [];
  for (const { rule, re } of rules) {
    if (re) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) re.lastIndex++;
        else spans.push({ start: m.index, end: m.index + m[0].length, rule });
      }
    } else {
      const needle = rule.match as string;
      let at = text.indexOf(needle);
      while (at >= 0) {
        spans.push({ start: at, end: at + needle.length, rule });
        at = text.indexOf(needle, at + needle.length);
      }
    }
  }
  return spans;
}

/** Stable string for a config, comparing rules by value (RegExp by source and flags). */
export function configKey(options: TokenizeOptions): string {
  const rules = options.highlights?.map((r) => {
    const m = typeof r.match === "string" ? `s:${r.match}` : `r:${r.match.source}/${r.match.flags}`;
    return `${m}|${r.tone ?? ""}|${r.className ?? ""}`;
  });
  return `${options.ansi ?? "theme"}\u0001${options.syntax ? 1 : 0}\u0001${rules?.join("\u0002") ?? ""}`;
}

/**
 * Builds a tokenizer for a config. Rules are compiled once; call the result
 * for each visible line.
 */
export function createLineTokenizer(options: TokenizeOptions = {}): (text: string) => RenderRun[] {
  const mode = options.ansi ?? "theme";
  const syntax = options.syntax === true;
  const rules = compile(options.highlights);
  return (text) => {
    const hasEsc = mode !== "strip" ? text.indexOf("\x1b") >= 0 : false;
    if (!hasEsc && !syntax && rules.length === 0) return [{ text: mode === "strip" ? stripAnsi(text) : text }];

    let plain: string;
    let runs: AnsiRun[] | undefined;
    if (hasEsc) {
      runs = tokenizeAnsi(text, mode);
      plain = runs.length === 1 ? runs[0].text : runs.map((r) => r.text).join("");
    } else plain = mode === "strip" ? stripAnsi(text) : text;

    const hl = rules.length > 0 ? findHighlights(plain, rules) : [];
    const syn = syntax ? syntaxSpans(plain) : [];
    if (hl.length === 0 && syn.length === 0 && !runs) return [{ text: plain }];

    // Boundaries: every start and end from the three layers.
    const cuts = new Set<number>([0, plain.length]);
    let pos = 0;
    const ansiAt: { end: number; style?: Style }[] = [];
    if (runs) {
      for (const r of runs) {
        pos += r.text.length;
        cuts.add(pos);
        ansiAt.push({ end: pos, style: ansiStyle(r, mode) });
      }
    }
    for (const s of hl) {
      cuts.add(s.start);
      cuts.add(s.end);
    }
    for (const s of syn) {
      cuts.add(s.start);
      cuts.add(s.end);
    }
    const points = [...cuts].sort((a, b) => a - b);

    const out: RenderRun[] = [];
    let ai = 0;
    for (let p = 0; p < points.length - 1; p++) {
      const a = points[p];
      const b = points[p + 1];
      if (b <= a) continue;
      while (ai < ansiAt.length - 1 && ansiAt[ai].end <= a) ai++;
      const ansi = runs ? ansiAt[ai]?.style : undefined;
      let rule: HighlightRule | undefined;
      for (const s of hl) {
        if (s.start <= a && s.end >= b) {
          rule = s.rule;
          break;
        }
      }
      let className: string | undefined;
      let tone: RenderRun["tone"];
      let style: RenderRun["style"];
      if (rule?.tone) {
        tone = rule.tone;
        // Keep ANSI weight and decoration, drop its colours.
        className = ansi?.className?.replace(/\b(?:text|bg)-log-[\w-]+|opacity-75/g, "").trim() || undefined;
      } else if (ansi) {
        className = ansi.className;
        style = ansi.style;
      } else if (syn.length > 0) {
        for (const s of syn) {
          if (s.start <= a && s.end >= b) {
            const st = SYNTAX[s.kind];
            className = st.className;
            tone = st.tone;
            break;
          }
        }
      }
      className = join(className, rule?.className);
      const text = plain.slice(a, b);
      const last = out[out.length - 1];
      if (
        last &&
        last.className === className &&
        last.tone === tone &&
        last.style?.color === style?.color &&
        last.style?.backgroundColor === style?.backgroundColor
      ) {
        last.text += text;
      } else {
        const run: RenderRun = { text };
        if (className) run.className = className;
        if (tone) run.tone = tone;
        if (style) run.style = style;
        out.push(run);
      }
    }
    return out;
  };
}

let memoKey = "";
let memoFn: ((text: string) => RenderRun[]) | undefined;

/** One-off convenience over {@link createLineTokenizer}; the last config is remembered by {@link configKey}. */
export function tokenizeLine(text: string, options: TokenizeOptions = {}): RenderRun[] {
  const key = configKey(options);
  if (!memoFn || key !== memoKey) {
    memoFn = createLineTokenizer(options);
    memoKey = key;
  }
  return memoFn(text);
}

/**
 * Least-recently-used cache of rendered rows, keyed by line index and a config
 * version (use {@link configKey}). A stale version counts as a miss.
 */
export class TokenCache {
  private readonly map = new Map<number, { version: string; runs: RenderRun[] }>();

  constructor(readonly capacity = 4000) {}

  get(line: number, version: string): RenderRun[] | undefined {
    const e = this.map.get(line);
    if (!e) return undefined;
    if (e.version !== version) {
      this.map.delete(line);
      return undefined;
    }
    this.map.delete(line);
    this.map.set(line, e);
    return e.runs;
  }

  set(line: number, version: string, runs: RenderRun[]): void {
    this.map.delete(line);
    if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    this.map.set(line, { version, runs });
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}
