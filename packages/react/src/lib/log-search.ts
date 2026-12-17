/**
 * Search core for the LogViewer engine. Runs over a chunk's bytes and line
 * index; results are `[line, startCol, endCol]` runs in UTF-16 columns of
 * the decoded visible line (the text after the last `\r`).
 */
import {
  COL_CR,
  COL_NON_ASCII,
  type IntList,
  type LogSearchOptions,
} from "@ctrl-k/lapis-react/lib/log-chunk";

/** A query ready to run: bytes for case-sensitive literals, else a RegExp. */
export type CompiledQuery =
  | { bytes: Uint8Array; length: number; re: null }
  | { bytes: null; length: 0; re: RegExp };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/**
 * Compiles a query. Returns `null` for an empty query and `{ error }` for an
 * invalid regular expression.
 */
export function compileQuery(
  query: string,
  options: LogSearchOptions = {},
): CompiledQuery | { error: string } | null {
  if (!query) return null;
  const { caseSensitive = false, wholeWord = false, regex = false } = options;
  if (!regex && !wholeWord && caseSensitive && !query.includes("\n")) {
    return { bytes: new TextEncoder().encode(query), length: query.length, re: null };
  }
  let source = regex ? query : escapeRe(query);
  if (wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  try {
    return { bytes: null, length: 0, re: new RegExp(source, caseSensitive ? "gmu" : "gimu") };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

const decoder = /* @__PURE__ */ new TextDecoder("utf-8", { ignoreBOM: true });

/** Lines of one chunk to search. */
export interface SearchTarget {
  bytes: Uint8Array;
  ends: Uint32Array;
  columns: Uint32Array;
  /** Absolute index of the chunk's line 0. */
  firstLine: number;
}

/**
 * Searches chunk lines `[from, to)` and appends matches to `out` as
 * `[line, startCol, endCol]`. Stops once `out` holds `max` matches and
 * returns `true` if it did.
 */
export function searchLines(
  t: SearchTarget,
  from: number,
  to: number,
  q: CompiledQuery,
  out: IntList,
  max: number,
): boolean {
  if (from >= to) return false;
  return q.re ? searchRegex(t, from, to, q.re, out, max) : searchBytes(t, from, to, q.bytes, q.length, out, max);
}

const lineStart = (ends: Uint32Array, li: number) => (li === 0 ? 0 : ends[li - 1]! + 1);

function visibleStart(bytes: Uint8Array, s: number, ve: number, flags: number): number {
  if (!(flags & COL_CR)) return s;
  const cr = bytes.subarray(s, ve).lastIndexOf(13);
  return cr >= 0 ? s + cr + 1 : s;
}

function visibleEnd(bytes: Uint8Array, s: number, end: number): number {
  return end > s && bytes[end - 1] === 13 ? end - 1 : end;
}

function searchBytes(
  t: SearchTarget,
  from: number,
  to: number,
  needle: Uint8Array,
  utf16Length: number,
  out: IntList,
  max: number,
): boolean {
  const { bytes, ends, columns, firstLine } = t;
  const n = needle.length;
  const segStart = lineStart(ends, from);
  const view = bytes.subarray(0, ends[to - 1]!);
  const first = needle[0]!;
  let li = from;
  let s = segStart;
  let ve = visibleEnd(bytes, s, ends[li]!);
  let vs = visibleStart(bytes, s, ve, columns[li]!);
  let p = segStart;
  for (;;) {
    p = view.indexOf(first, p);
    if (p < 0) return false;
    if (p >= ends[li]!) {
      while (li < to && p >= ends[li]!) li++;
      if (li >= to) return false;
      s = lineStart(ends, li);
      ve = visibleEnd(bytes, s, ends[li]!);
      vs = visibleStart(bytes, s, ve, columns[li]!);
    }
    if (p < vs) {
      p = vs;
      continue;
    }
    if (p + n > ve) {
      p = ends[li]! + 1;
      continue;
    }
    let k = 1;
    while (k < n && bytes[p + k] === needle[k]) k++;
    if (k < n) {
      p++;
      continue;
    }
    const ascii = !(columns[li]! & COL_NON_ASCII);
    const col = ascii ? p - vs : decoder.decode(bytes.subarray(vs, p)).length;
    out.push(firstLine + li);
    out.push(col);
    out.push(col + (ascii ? n : utf16Length));
    if (out.size >= max * 3) return true;
    p += n;
  }
}

function searchRegex(
  t: SearchTarget,
  from: number,
  to: number,
  re: RegExp,
  out: IntList,
  max: number,
): boolean {
  const { bytes, ends, columns, firstLine } = t;
  const segStart = lineStart(ends, from);
  const text = decoder.decode(bytes.subarray(segStart, ends[to - 1]!));
  // Line bounds in string offsets, advanced lazily as matches move forward.
  let li = from;
  let ls = 0;
  let le = text.indexOf("\n", ls);
  if (le < 0) le = text.length;
  let ve = 0;
  let vs = 0;
  const bounds = () => {
    ve = le > ls && text.charCodeAt(le - 1) === 13 ? le - 1 : le;
    vs = ls;
    if (columns[li]! & COL_CR) {
      const cr = text.lastIndexOf("\r", ve - 1);
      if (cr >= ls) vs = cr + 1;
    }
  };
  bounds();
  re.lastIndex = 0;
  for (;;) {
    const m = re.exec(text);
    if (!m) return false;
    const at = m.index;
    const len = m[0].length;
    if (len === 0) {
      re.lastIndex = at + 1;
      continue;
    }
    if (at > le) {
      while (at > le && li < to - 1) {
        ls = le + 1;
        li++;
        le = text.indexOf("\n", ls);
        if (le < 0) le = text.length;
      }
      bounds();
    }
    if (at < vs) {
      re.lastIndex = vs;
      continue;
    }
    if (at >= ve) continue;
    out.push(firstLine + li);
    out.push(at - vs);
    out.push(Math.min(at + len, ve) - vs);
    if (out.size >= max * 3) return true;
  }
}
