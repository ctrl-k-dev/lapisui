/**
 * Opt-in pattern colouring for plain log lines (LogViewer `syntax`).
 *
 * One combined global regex runs over the line. Each alternative is a capture
 * group, so the first group that matched says what the span is. Spans never
 * overlap. Quantifiers are bounded and path-like patterns start only at a
 * word edge, so a 100k-character line cannot make it blow up.
 *
 * Lowercase and capitalised level words (`warning:`, `Error:`) are coloured
 * only where the level detector reads them (log-detect `sniffLevel`): at the
 * start of the message or right after a `file.go:12:` location. Prose that
 * mentions "warning: see below" mid-line stays plain.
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
  ["error", String.raw`\b(?:ERROR|ERR|FATAL|FAILED|FAIL|CRITICAL|CRIT|PANIC|panic)\b|\[(?:[Ee]rror|[Ff]atal)\]`],
  ["warn", String.raw`\b(?:WARNING|WARN|DEPRECATED)\b|\[[Ww]arn(?:ing)?\]`],
  ["muted", String.raw`\b(?:INFO|NOTICE|DEBUG|TRACE|VERBOSE)\b|\[(?:[Ii]nfo|[Dd]ebug|[Tt]race)\]`],
  ["success", String.raw`\b(?:PASSED|PASS|SUCCESS|OK)\b|[✓✔]`],
  ["method", String.raw`\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)(?= /)`],
  ["number", String.raw`\b\d{1,15}(?:\.\d{1,9})?[ ]?(?:ms|µs|us|ns|sec|min|[KMGT]i?B|kB|[smhB%])(?![\w])`],
  ["status-error", String.raw`(?<=\s|status=|"status":)[45]\d\d(?=[\s,}]|$)`],
  ["status-ok", String.raw`(?<=\s|status=|"status":)[23]\d\d(?=[\s,}]|$)`],
];

const KINDS = PARTS.map((p) => p[0]);
const SYNTAX_RE = new RegExp(PARTS.map((p) => `(${p[1]})`).join("|"), "g");
const NONE: readonly SyntaxSpan[] = Object.freeze([]);

// Level words as log-detect reads them, lowercase, with their span kind.
const LEVEL_WORDS: Record<string, SyntaxKind> = {
  error: "error",
  err: "error",
  fatal: "error",
  critical: "error",
  crit: "error",
  panic: "error",
  warn: "warn",
  warning: "warn",
  info: "muted",
  notice: "muted",
  debug: "muted",
  trace: "muted",
  verbose: "muted",
};

// contentStart: blanks and one ISO-8601 timestamp.
const CONTENT_RE = /[ \t]*(?:\d{4}-\d\d-\d\d[T ]\S{0,64}[ \t]+)?/y;
// messageStart's other prefixes, tried when the message starts with a digit, `[` or `name |`.
const PREFIX_RE =
  /(?:(?:\d\d:\d\d:\d\d\S{0,40}|\d{10,13}(?:\.\d{1,9})?|\[[^\]]{0,94}\]|[\w./-]{1,64}[ \t]*\||(?:ERROR|ERR|WARNING|WARN|INFO|NOTICE|DEBUG|TRACE|VERBOSE|FATAL|CRITICAL|CRIT|PANIC))[ \t]+){1,8}/y;
// locationEnd: `file.ext:line:` or `file.ext:line:col:`, then blanks.
// A leading `name |` container prefix.
const PIPE_RE = /[\w./-]{1,64}[ \t]*\|/y;
// A level in the prefix is the line's level, so the words after the location are not.
const PREFIX_LEVEL_RE =
  /\b(?:ERROR|ERR|WARNING|WARN|INFO|NOTICE|DEBUG|TRACE|VERBOSE|FATAL|CRITICAL|CRIT|PANIC)\b|\[(?:[Ee]rror|[Ff]atal|[Ww]arn(?:ing)?|[Ii]nfo|[Dd]ebug|[Tt]race)\]/;
const LOCATION_RE = /((?:[A-Za-z]:[\\/])?[\w.\\/@+~-]{1,256}):\d{1,9}(?::\d{1,9})?:[ \t]*/y;
const EXTENSION_RE = /\.(?=[0-9]{0,7}[A-Za-z])[A-Za-z0-9]{1,8}$/;

function sticky(re: RegExp, line: string, at: number): number {
  re.lastIndex = at;
  return re.test(line) ? re.lastIndex : -1;
}

// Where a level word would start after a location at `at`, or -1.
function afterLocation(line: string, at: number): number {
  LOCATION_RE.lastIndex = at;
  const m = LOCATION_RE.exec(line);
  if (!m) return -1;
  const file = m[1];
  return /[\\/]/.test(file) || EXTENSION_RE.test(file) ? LOCATION_RE.lastIndex : -1;
}

// A level word at `p`: 3–8 letters, all caps or only the first, then `:`
// (or `[` at the message start, as in `error[E0308]:`; or ` error:` after
// `fatal` behind a location).
function levelWordAt(line: string, p: number, atStart: boolean): SyntaxSpan | null {
  let q = p;
  let upper = true;
  let restLower = true;
  for (; q < line.length && q - p <= 8; q++) {
    const c = line.charCodeAt(q);
    if (c >= 97 && c <= 122) upper = false;
    else if (c >= 65 && c <= 90) {
      if (q > p) restLower = false;
    } else break;
  }
  const len = q - p;
  if (len < 3 || len > 8 || !(upper || restLower)) return null;
  const c = line.charCodeAt(q);
  if (c >= 48 && c <= 57) return null;
  const word = line.slice(p, q).toLowerCase();
  const kind = LEVEL_WORDS[word];
  if (!kind) return null;
  const next = line[q];
  if (next === ":" || (atStart && next === "[") || (!atStart && word === "fatal" && line.startsWith(" error:", q)))
    return { start: p, end: q, kind };
  return null;
}

/** The level word the detector reads without a level prefix, if any. */
function messageLevel(line: string): SyntaxSpan | null {
  const i = sticky(CONTENT_RE, line, 0);
  if (i < 0 || i >= line.length) return null;
  const word = levelWordAt(line, i, true);
  if (word) return word;
  let at = afterLocation(line, i);
  if (at < 0) {
    const c = line.charCodeAt(i);
    if ((c >= 48 && c <= 57) || c === 91 || sticky(PIPE_RE, line, i) > i) {
      const m = sticky(PREFIX_RE, line, i);
      if (m > i && !PREFIX_LEVEL_RE.test(line.slice(i, m))) at = afterLocation(line, m);
    }
  }
  return at >= 0 ? levelWordAt(line, at, false) : null;
}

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
  const level = messageLevel(line);
  if (level) {
    // Spans are ordered and never overlap: insert it unless a pattern already covers it.
    const list = (out ??= []);
    let k = 0;
    while (k < list.length && list[k].end <= level.start) k++;
    if (k === list.length || list[k].start >= level.end) list.splice(k, 0, level);
  }
  return (out ?? NONE) as SyntaxSpan[];
}
