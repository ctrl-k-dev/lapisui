/**
 * Search-match painting for the LogViewer (design doc 6.5).
 *
 * Matches come from the engine as UTF-16 offsets into the decoded line,
 * escapes included. Rows render the text with escapes removed, so offsets
 * are mapped first. Visible matches are painted with the CSS Custom
 * Highlight API over the rows' existing text nodes: no re-render, no layout.
 * The current match is a real `<mark>` rendered by the row.
 */

/**
 * Maps offsets in a raw line (with ANSI escapes) to offsets in the text the
 * row shows (escapes removed). Returns `null` when the line has no escape.
 * Uses the same sequence rules as `tokenizeAnsi`.
 */
export function ansiOffsetMap(raw: string): Int32Array | null {
  let i = raw.indexOf("\x1b");
  if (i < 0) return null;
  const len = raw.length;
  const map = new Int32Array(len + 1);
  let plain = 0;
  let pos = 0;
  while (pos < len) {
    if (pos === i) {
      const next = escapeEnd(raw, i);
      for (let k = i; k < next && k < len; k++) map[k] = plain;
      pos = Math.min(next, len);
      i = raw.indexOf("\x1b", pos);
      if (i < 0) i = len + 1;
      continue;
    }
    map[pos] = plain++;
    pos++;
  }
  map[len] = plain;
  return map;
}

/** Index after the escape sequence starting at `i`. */
function escapeEnd(line: string, i: number): number {
  const len = line.length;
  const c1 = line.charCodeAt(i + 1);
  if (c1 === 91) {
    let j = i + 2;
    for (; j < len; j++) {
      const c = line.charCodeAt(j);
      if (!((c >= 48 && c <= 57) || c === 59 || c === 58 || (c >= 60 && c <= 63))) break;
    }
    while (j < len && line.charCodeAt(j) >= 32 && line.charCodeAt(j) <= 47) j++;
    return j + 1;
  }
  if (c1 === 93 || c1 === 80 || c1 === 95 || c1 === 94 || c1 === 88) {
    let j = i + 2;
    for (; j < len; j++) {
      const c = line.charCodeAt(j);
      if (c === 7) break;
      if (c === 27 && line.charCodeAt(j + 1) === 92) {
        j++;
        break;
      }
    }
    return j + 1;
  }
  let j = i + 1;
  while (j < len && line.charCodeAt(j) >= 32 && line.charCodeAt(j) <= 47) j++;
  return j + 1;
}

/**
 * Converts raw `[start, end, …]` match offsets to shown-text offsets,
 * clipped to `limit` (the rendered length). Empty results are dropped.
 */
export function mapMatches(raw: Int32Array | readonly number[], map: Int32Array | null, limit: number): number[] {
  const out: number[] = [];
  for (let k = 0; k + 1 < raw.length; k += 2) {
    let s = raw[k]!;
    let e = raw[k + 1]!;
    if (map) {
      s = map[Math.min(s, map.length - 1)]!;
      e = map[Math.min(e, map.length - 1)]!;
    }
    s = Math.min(s, limit);
    e = Math.min(e, limit);
    if (e > s) out.push(s, e);
  }
  return out;
}

/**
 * Builds DOM `Range`s over the text nodes inside `root` for `[start, end, …]`
 * text offsets. Ranges may span several text nodes (styled runs).
 */
export function rangesFor(root: Node, offsets: readonly number[], skip?: readonly [number, number]): Range[] {
  if (offsets.length === 0) return [];
  const doc = root.ownerDocument ?? (root as Document);
  const nodes: Text[] = [];
  const starts: number[] = [];
  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  let total = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    nodes.push(t);
    starts.push(total);
    total += t.data.length;
  }
  if (nodes.length === 0) return [];
  const locate = (offset: number, end: boolean): [Text, number] => {
    // Last node whose start is <= offset (for an end, < offset when on a boundary).
    let lo = 0;
    let hi = nodes.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (end ? starts[mid]! < offset : starts[mid]! <= offset) lo = mid;
      else hi = mid - 1;
    }
    const node = nodes[lo]!;
    return [node, Math.min(node.data.length, Math.max(0, offset - starts[lo]!))];
  };
  const out: Range[] = [];
  for (let k = 0; k + 1 < offsets.length; k += 2) {
    const s = offsets[k]!;
    const e = offsets[k + 1]!;
    if (skip && s === skip[0] && e === skip[1]) continue;
    if (s >= total) continue;
    const range = doc.createRange();
    const [sn, so] = locate(s, false);
    const [en, eo] = locate(Math.min(e, total), true);
    range.setStart(sn, so);
    range.setEnd(en, eo);
    out.push(range);
  }
  return out;
}

/** Whether the CSS Custom Highlight API is available. */
export function supportsHighlights(): boolean {
  return (
    typeof CSS !== "undefined" &&
    "highlights" in CSS &&
    typeof (globalThis as { Highlight?: unknown }).Highlight === "function"
  );
}

/** The highlight name styled by `::highlight(log-match)` in globals.css. */
export const MATCH_HIGHLIGHT = "log-match";

type HighlightCtor = new () => { add(range: Range): unknown };
type HighlightRegistry = Map<string, unknown>;

const owners = new Map<string, Range[]>();

/**
 * Sets the match ranges one viewer contributes. All viewers on the page
 * share one `log-match` highlight, so each keeps its own slice.
 */
export function setMatchRanges(owner: string, ranges: Range[]): void {
  if (!supportsHighlights()) return;
  if (ranges.length === 0) {
    if (!owners.has(owner)) return;
    owners.delete(owner);
  } else owners.set(owner, ranges);
  const registry = (CSS as unknown as { highlights: HighlightRegistry }).highlights;
  if (owners.size === 0) {
    registry.delete(MATCH_HIGHLIGHT);
    return;
  }
  const Ctor = (globalThis as unknown as { Highlight: HighlightCtor }).Highlight;
  const highlight = new Ctor();
  for (const r of owners.values()) for (const x of r) highlight.add(x);
  registry.set(MATCH_HIGHLIGHT, highlight);
}
