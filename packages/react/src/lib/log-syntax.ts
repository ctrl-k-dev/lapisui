/**
 * Opt-in pattern colouring for plain log lines (LogViewer `syntax`).
 *
 * One combined global regex runs over the line. Each alternative is a capture
 * group, so the first group that matched says what the span is. Spans never
 * overlap. Quantifiers are bounded and path-like patterns start only at a
 * word edge, so a 100k-character line cannot make it blow up.
 */

/** What a span is. The renderer maps each kind to a token class. */
export type SyntaxKind =
  | "error"
  | "warn"
  | "muted"
  | "success"
  | "link"
  | "string"
  | "number"
  | "id"
  | "key"
  | "method"
  | "status-error"
  | "status-ok";

/** A coloured stretch of a line: `[start, end)` in UTF-16 units. */
export interface SyntaxSpan {
  start: number;
  end: number;
  kind: SyntaxKind;
}

/** One alternative: the kind it produces and its source. */
const PARTS: [SyntaxKind, string][] = [
  // Timestamps first, so their digits are not read as numbers.
  ["muted", String.raw`\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d{1,9})?(?:Z|[+-]\d\d:?\d\d)?|\b\d\d:\d\d:\d\d(?:[.,]\d{1,9})?\b`],
  ["link", String.raw`(?:https?|wss?|ftps?|file|postgres(?:ql)?|mysql|redis|mongodb|amqp)://[^\s"'<>)\]]{1,2000}|(?<![\w.@/~-])(?:\.{0,2}/)?[\w.@-]{1,128}(?:/[\w.@-]{1,128}){1,32}:\d{1,6}(?::\d{1,6})?`],
  ["id", String.raw`\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|\b\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?\b|\b(?=[0-9a-f]{0,63}[a-f])(?=[0-9a-f]{0,63}\d)[0-9a-f]{12,64}\b`],
  ["key", String.raw`"[\w.-]{1,64}"(?=\s{0,3}:)|(?<![\w.-])[A-Za-z_][\w.-]{0,40}(?==)`],
  ["string", String.raw`"(?:[^"\\\n]|\\.){0,500}"`],
  ["error", String.raw`\b(?:ERROR|FATAL|FAILED|FAIL|CRITICAL|PANIC|panic)\b|\[(?:error|fatal)\]`],
  ["warn", String.raw`\b(?:WARNING|WARN|DEPRECATED)\b|\[warn(?:ing)?\]`],
  ["muted", String.raw`\b(?:INFO|DEBUG|TRACE)\b|\[(?:info|debug|trace)\]`],
  ["success", String.raw`\b(?:PASSED|PASS|SUCCESS|OK)\b|[✓✔]`],
  ["method", String.raw`\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)(?= /)`],
  ["number", String.raw`\b\d{1,15}(?:\.\d{1,9})?[ ]?(?:ms|µs|us|ns|sec|min|[KMGT]i?B|kB|[smhB%])(?![\w])`],
  ["status-error", String.raw`(?<=\s|status=|"status":)[45]\d\d(?=[\s,}]|$)`],
  ["status-ok", String.raw`(?<=\s|status=|"status":)[23]\d\d(?=[\s,}]|$)`],
];

const KINDS = PARTS.map((p) => p[0]);
const SYNTAX_RE = new RegExp(PARTS.map((p) => `(${p[1]})`).join("|"), "g");
const NONE: readonly SyntaxSpan[] = Object.freeze([]);

/**
 * Finds colourable spans in one line. Returns an empty array when nothing
 * matches. Do not mutate the result.
 */
export function syntaxSpans(line: string): SyntaxSpan[] {
  const re = SYNTAX_RE;
  re.lastIndex = 0;
  let out: SyntaxSpan[] | undefined;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const text = m[0];
    if (text.length === 0) {
      re.lastIndex++;
      continue;
    }
    let g = 1;
    while (m[g] === undefined) g++;
    (out ??= []).push({ start: m.index, end: m.index + text.length, kind: KINDS[g - 1] });
  }
  return (out ?? NONE) as SyntaxSpan[];
}
