/**
 * Shared types and small helpers for the LogViewer engine and its mirror.
 *
 * Line indices everywhere are absolute and 0-based: line `i` keeps its index
 * when older lines are evicted. The number people see is `i + 1`.
 */

/** A log level, as sniffed from a line. */
export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

/** A level filter value. `"none"` matches lines with no detected level. */
export type LogLevelFilter = LogLevel | "none";

/** Level names by code. Code `0` means no level. */
export const LOG_LEVELS: readonly (LogLevel | null)[] = [
  null,
  "trace",
  "debug",
  "info",
  "warn",
  "error",
  "fatal",
];

/** The code for a level name (`0` for `"none"`). */
export function levelCode(level: LogLevelFilter): number {
  return level === "none" ? 0 : LOG_LEVELS.indexOf(level);
}

/** What a marker points at. */
export type LogMarkerKind =
  | "build-failed"
  | "test-failed"
  | "exception"
  | "error"
  | "warning"
  | "custom";

/** A problem marker on a line. */
export interface LogMarker {
  line: number;
  kind: LogMarkerKind;
  label: string;
}

/** An app marker rule, evaluated in the engine on every line. */
export interface LogMarkerRule {
  /** A string is matched case-sensitively on the line's bytes. */
  match: string | RegExp;
  kind?: "custom";
  label: string;
}

/**
 * Marker codes, stored one byte per line. Higher wins, so the most specific
 * kind is the numeric max. App rules use `MARKER_CUSTOM + ruleIndex`.
 */
export const MARKER_WARNING = 1;
export const MARKER_ERROR = 2;
export const MARKER_EXCEPTION = 3;
export const MARKER_TEST_FAILED = 4;
export const MARKER_BUILD_FAILED = 5;
export const MARKER_CUSTOM = 6;

/** Kinds in code order (code `k` is `MARKER_KINDS[k - 1]`). */
export const MARKER_KINDS: readonly LogMarkerKind[] = [
  "warning",
  "error",
  "exception",
  "test-failed",
  "build-failed",
  "custom",
];

/** Built-in labels by kind. */
export const MARKER_LABELS: Record<Exclude<LogMarkerKind, "custom">, string> = {
  "build-failed": "Build failed",
  "test-failed": "Test failed",
  exception: "Exception",
  error: "Error",
  warning: "Warning",
};

/** The kind for a marker code, or `null` for `0`. */
export function markerKind(code: number): LogMarkerKind | null {
  if (code <= 0) return null;
  return MARKER_KINDS[Math.min(code, MARKER_CUSTOM) - 1] ?? null;
}

/** Index into per-kind arrays (0–5) for a marker code. */
export function kindSlot(code: number): number {
  return Math.min(code, MARKER_CUSTOM) - 1;
}

/** Bit flags in the per-line columns word. */
export const COL_NON_ASCII = 0x80000000;
/** The line has a `\r` inside it: only the text after the last one shows. */
export const COL_CR = 0x40000000;
export const COL_MASK = 0x3fffffff;

/**
 * The visible byte range of a line in a chunk. `start` is the line's first
 * byte, `end` the position of its `\n` (or the data end for an open line).
 * Drops a trailing `\r` (CRLF) and, when `flags` has `COL_CR`, everything up
 * to the last `\r`. Writes `[visibleStart, visibleEnd]` into `out`.
 */
export function lineSpan(
  bytes: Uint8Array,
  start: number,
  end: number,
  flags: number,
  out: Int32Array | number[],
): void {
  let ve = end;
  if (ve > start && bytes[ve - 1] === 13) ve--;
  let vs = start;
  if (flags & COL_CR) {
    const cr = bytes.subarray(start, ve).lastIndexOf(13);
    if (cr >= 0) vs = start + cr + 1;
  }
  out[0] = vs;
  out[1] = ve;
}

/** A growable `Int32Array` with a movable head (for eviction). */
export class IntList {
  a: Int32Array;
  n = 0;
  head = 0;
  constructor(capacity = 64) {
    this.a = new Int32Array(capacity);
  }
  get size(): number {
    return this.n - this.head;
  }
  push(v: number): void {
    if (this.n === this.a.length) this.grow(this.n + 1);
    this.a[this.n++] = v;
  }
  pushAll(v: Int32Array): void {
    if (this.n + v.length > this.a.length) this.grow(this.n + v.length);
    this.a.set(v, this.n);
    this.n += v.length;
  }
  grow(min: number): void {
    // Compact the evicted head away while growing.
    const live = this.n - this.head;
    const next = new Int32Array(Math.max(64, min - this.head, live * 2));
    next.set(this.a.subarray(this.head, this.n));
    this.a = next;
    this.n = live;
    this.head = 0;
  }
  /** Live values (a view, valid until the next write). */
  view(): Int32Array {
    return this.a.subarray(this.head, this.n);
  }
  clear(): void {
    this.n = 0;
    this.head = 0;
  }
}

/** First index in sorted `a[lo, hi)` with `a[i] >= v` (stride 1 or 3). */
export function lowerBound(a: Int32Array, lo: number, hi: number, v: number, stride = 1): number {
  let l = lo / stride;
  let h = hi / stride;
  while (l < h) {
    const m = (l + h) >>> 1;
    if (a[m * stride]! < v) l = m + 1;
    else h = m;
  }
  return l * stride;
}

/**
 * Sorted line lists per marker kind, so "next problem after line N" is a
 * binary search. Shared by the engine and the mirror.
 */
export class MarkerIndex {
  readonly kinds: IntList[] = MARKER_KINDS.map(() => new IntList());

  /** Adds a line under a code's kind. Idempotent; keeps the list sorted. */
  add(line: number, code: number): void {
    if (code <= 0) return;
    const list = this.kinds[kindSlot(code)]!;
    if (list.n === list.head || list.a[list.n - 1]! < line) {
      list.push(line);
      return;
    }
    const i = lowerBound(list.a, list.head, list.n, line);
    if (list.a[i] === line) return;
    list.push(0);
    list.a.copyWithin(i + 1, i, list.n - 1);
    list.a[i] = line;
  }

  /** Removes a line from a code's kind, if present. */
  remove(line: number, code: number): void {
    if (code <= 0) return;
    const list = this.kinds[kindSlot(code)]!;
    const i = lowerBound(list.a, list.head, list.n, line);
    if (i >= list.n || list.a[i] !== line) return;
    list.a.copyWithin(i, i + 1, list.n);
    list.n--;
  }

  /** Drops lines before `firstLine`. */
  evict(firstLine: number): void {
    for (const list of this.kinds) list.head = lowerBound(list.a, list.head, list.n, firstLine);
  }

  /** Marker count for a kind. */
  count(kind: LogMarkerKind): number {
    return this.kinds[MARKER_KINDS.indexOf(kind)]!.size;
  }

  /** Sorted line indices for a kind (a view; copy it to keep it). */
  lines(kind: LogMarkerKind): Int32Array {
    return this.kinds[MARKER_KINDS.indexOf(kind)]!.view();
  }

  /**
   * The nearest marked line after (`dir` 1) or before (`dir` -1) `from`,
   * among `kinds` (all kinds when omitted). `-1` if there is none.
   */
  next(from: number, kinds?: readonly LogMarkerKind[], dir: 1 | -1 = 1): number {
    let best = -1;
    for (let k = 0; k < MARKER_KINDS.length; k++) {
      if (kinds && !kinds.includes(MARKER_KINDS[k]!)) continue;
      const list = this.kinds[k]!;
      if (dir === 1) {
        const i = lowerBound(list.a, list.head, list.n, from + 1);
        if (i < list.n && (best < 0 || list.a[i]! < best)) best = list.a[i]!;
      } else {
        const i = lowerBound(list.a, list.head, list.n, from) - 1;
        if (i >= list.head && list.a[i]! > best) best = list.a[i]!;
      }
    }
    return best;
  }

  clear(): void {
    for (const list of this.kinds) list.clear();
  }
}

/** Search options. */
export interface LogSearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
  regex?: boolean;
}

/** View filter. `null` (or empty) shows every line. */
export interface LogFilter {
  /** Levels to show. Omit to show every level. */
  levels?: readonly LogLevelFilter[] | null;
  /** Show only lines with a search match. Ignored while there is no query. */
  onlyMatches?: boolean;
  /** Lines of context around each shown line, like `grep -C`. */
  context?: number;
}

/** Engine options that can change after creation. */
export interface LogEngineOptions {
  /** Keep at least this many recent lines; older whole chunks are evicted. */
  maxLines?: number;
  /** Keep at least this many recent bytes; older whole chunks are evicted. */
  maxBytes?: number;
  /** Built-in problem detectors: all, none, or a list of kinds. */
  detectors?: boolean | readonly LogMarkerKind[];
  /** App marker rules. */
  markers?: readonly LogMarkerRule[];
  /** Search stops after this many matches. Default 1,000,000. */
  maxMatches?: number;
}

/** Commands from the client to the engine host. */
export type LogCommand =
  | { t: "append"; data: string | Uint8Array }
  | { t: "end" }
  | { t: "load"; stream: ReadableStream<Uint8Array> }
  | { t: "clear" }
  | { t: "search"; query: string | null; options?: LogSearchOptions }
  | { t: "filter"; filter: LogFilter | null }
  | { t: "options"; options: LogEngineOptions };

/** Messages from the engine host to the client. */
export type LogHostMessage =
  | { t: "ready" }
  | { t: "update"; u: LogUpdate }
  | { t: "error"; message: string };

/**
 * New or changed data for one chunk. In copy mode the arrays hold only what
 * is new since the last update (from `byteOffset` / `lineOffset`). In shared
 * mode (`shared`) they are the engine's own arrays, offsets are 0, and the
 * mirror keeps references instead of copying.
 */
export interface ChunkDelta {
  id: number;
  /** Absolute index of the chunk's first line. */
  firstLine: number;
  /** Closed lines in the chunk. */
  lines: number;
  /** Valid bytes, including an open last line. */
  byteLength: number;
  sealed: boolean;
  shared: boolean;
  byteOffset: number;
  bytes: Uint8Array;
  lineOffset: number;
  /** Per line: position of the terminating `\n`. */
  ends: Uint32Array;
  levels: Uint8Array;
  columns: Uint32Array;
  markers: Uint8Array;
}

/** Search progress since the last update. */
export interface SearchDelta {
  gen: number;
  /** Drop earlier results first (new query). */
  reset: boolean;
  /** New matches as runs of `[line, startCol, endCol]` (UTF-16 columns). */
  runs: Int32Array;
  count: number;
  done: boolean;
  capped: boolean;
  /** Lines searched so far (absolute end). */
  searched: number;
  error: string | null;
}

/** View index changes since the last update. */
export interface ViewDelta {
  gen: number;
  reset: boolean;
  /** No filter: the view is every line. */
  identity: boolean;
  /** New view entries (absolute line indices, ascending). */
  lines: Int32Array;
  done: boolean;
}

/** One batched update from the engine. */
export interface LogUpdate {
  /** Commands processed so far (set by the host). */
  ack: number;
  /** No work pending (set by the host). */
  idle: boolean;
  /** Everything was cleared; drop all state before applying the rest. */
  reset: boolean;
  firstLine: number;
  /** Retained lines, including an open last line. */
  lineCount: number;
  /** The open (unterminated) last line, if any. Its bytes are in the last chunk. */
  open: { level: number; columns: number } | null;
  chunks: ChunkDelta[];
  /** Retroactive marker changes as `[line, oldCode, newCode]` triples. */
  markerPatches: Int32Array | null;
  /** Chunks whose marker codes were recomputed (rule change). */
  markerChunks: { id: number; markers: Uint8Array }[] | null;
  search: SearchDelta | null;
  view: ViewDelta | null;
  /** Bytes ingested in total, and bytes waiting to be ingested. */
  bytesIngested: number;
  bytesQueued: number;
  /** Input has ended (`end()`, or a loaded source ran out) and nothing was appended since. */
  ended: boolean;
}
