/**
 * Main-thread, read-only mirror of the LogViewer engine's data: chunks, line
 * index, markers, search results and the view index. Visible rows read from
 * it synchronously. React subscribes with `useSyncExternalStore` through
 * `subscribe` and `version`.
 *
 * Line indices are absolute and 0-based (they survive eviction); valid
 * indices are `[firstLine, firstLine + lineCount)`. Show `index + 1`.
 */
import {
  COL_MASK,
  COL_NON_ASCII,
  IntList,
  LOG_LEVELS,
  MARKER_KINDS,
  MARKER_LABELS,
  MarkerIndex,
  lineSpan,
  lowerBound,
  markerKind,
  type ChunkDelta,
  type LogLevel,
  type LogMarker,
  type LogMarkerKind,
  type LogUpdate,
} from "@ctrl-k/lapis-react/lib/log-chunk";

interface MirrorChunk {
  id: number;
  firstLine: number;
  lines: number;
  byteLength: number;
  sealed: boolean;
  bytes: Uint8Array;
  ends: Uint32Array;
  levels: Uint8Array;
  columns: Uint32Array;
  markers: Uint8Array;
}

/** Search state as the mirror sees it. */
export interface LogSearchState {
  gen: number;
  /** Matches found so far (capped at `maxMatches`). */
  count: number;
  done: boolean;
  capped: boolean;
  /** Absolute line the scan has reached. */
  searched: number;
  /** Message of an invalid regular expression. */
  error: string | null;
}

/** Ingest progress. */
export interface LogIngestState {
  bytesIngested: number;
  bytesQueued: number;
  /** No engine work pending. */
  idle: boolean;
  /** Input has ended and nothing was appended since: a static log. */
  ended: boolean;
}

const CACHE = 512;

/** Read-only mirror of the engine's data. */
export class LogMirror {
  /** Bumped on every applied update. */
  version = 0;
  firstLine = 0;
  /** Retained lines, including an open (unterminated) last line. */
  lineCount = 0;
  /** Marker counts and sorted lines per kind. */
  readonly markers = new MarkerIndex();
  search: LogSearchState = { gen: 0, count: 0, done: true, capped: false, searched: 0, error: null };
  ingest: LogIngestState = { bytesIngested: 0, bytesQueued: 0, idle: true, ended: false };
  /** Labels for app marker rules, by rule index. */
  ruleLabels: readonly string[] = [];

  private chunks: MirrorChunk[] = [];
  private open: { level: number; columns: number } | null = null;
  private runs = new IntList(3 * 256);
  private viewIdentity = true;
  private viewLines = new IntList(256);
  private viewGen = 0;
  private viewDoneFlag = true;
  private listeners = new Set<() => void>();
  private cache = new Map<number, string>();
  private span = new Int32Array(2);
  private decoder = new TextDecoder("utf-8", { ignoreBOM: true });

  /** The 1-based number of the first retained line. */
  get firstLineNumber(): number {
    return this.firstLine + 1;
  }

  /** Whether the last line is still open (no `\n` yet). */
  get hasOpenLine(): boolean {
    return this.open !== null;
  }

  /** Subscribes to changes. Returns an unsubscribe function. */
  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  /** Snapshot for `useSyncExternalStore`. */
  getSnapshot = (): number => this.version;

  // --- reading lines ---

  private chunkIndex(line: number): number {
    const cs = this.chunks;
    let lo = 0;
    let hi = cs.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >>> 1;
      if (cs[m]!.firstLine <= line) lo = m;
      else hi = m - 1;
    }
    return lo;
  }

  // Locates a closed line: chunk and local index, or null.
  private locate(line: number): [MirrorChunk, number] | null {
    if (line < this.firstLine || !this.chunks.length) return null;
    const c = this.chunks[this.chunkIndex(line)]!;
    const li = line - c.firstLine;
    return li >= 0 && li < c.lines ? [c, li] : null;
  }

  private isOpen(line: number): boolean {
    return this.open !== null && line === this.firstLine + this.lineCount - 1;
  }

  /** Decoded text of a line, after the last `\r`, without the line break. */
  getLine(line: number): string {
    const cached = this.cache.get(line);
    if (cached !== undefined) return cached;
    let text = "";
    const at = this.locate(line);
    if (at) {
      const [c, li] = at;
      const s = li === 0 ? 0 : c.ends[li - 1]! + 1;
      lineSpan(c.bytes, s, c.ends[li]!, c.columns[li]!, this.span);
      text = this.decoder.decode(c.bytes.subarray(this.span[0], this.span[1]));
      if (this.cache.size >= CACHE) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(line, text);
    } else if (this.isOpen(line)) {
      const c = this.chunks[this.chunks.length - 1]!;
      const s = c.lines === 0 ? 0 : c.ends[c.lines - 1]! + 1;
      lineSpan(c.bytes, s, c.byteLength, this.open!.columns, this.span);
      text = this.decoder.decode(c.bytes.subarray(this.span[0], this.span[1]));
    }
    return text;
  }

  /** Level code of a line (0 none, 1 trace … 6 fatal). */
  getLevelCode(line: number): number {
    const at = this.locate(line);
    if (at) return at[0].levels[at[1]]!;
    return this.isOpen(line) ? this.open!.level : 0;
  }

  /** Sniffed level of a line, or `null`. */
  getLevel(line: number): LogLevel | null {
    return LOG_LEVELS[this.getLevelCode(line)] ?? null;
  }

  private rawColumns(line: number): number {
    const at = this.locate(line);
    if (at) return at[0].columns[at[1]]!;
    return this.isOpen(line) ? this.open!.columns : 0;
  }

  /**
   * Display columns of a line: tabs to 8, escapes skipped, one per code
   * point. Exact for ASCII lines; check `isAscii` before trusting it for
   * wide characters.
   */
  getColumns(line: number): number {
    return this.rawColumns(line) & COL_MASK;
  }

  /** Whether the visible line is pure ASCII. */
  isAscii(line: number): boolean {
    return (this.rawColumns(line) & COL_NON_ASCII) === 0;
  }

  /** The marker on a line, or `null`. */
  getMarker(line: number): LogMarker | null {
    const at = this.locate(line);
    if (!at) return null;
    const code = at[0].markers[at[1]]!;
    const kind = markerKind(code);
    if (!kind) return null;
    const label = kind === "custom" ? (this.ruleLabels[code - 6] ?? "Marker") : MARKER_LABELS[kind];
    return { line, kind, label };
  }

  /** Marker kind code of a line (0 none). */
  getMarkerCode(line: number): number {
    const at = this.locate(line);
    return at ? at[0].markers[at[1]]! : 0;
  }

  /** Next / previous marked line from `from`, or -1. */
  nextMarker(from: number, kinds?: readonly LogMarkerKind[], dir: 1 | -1 = 1): number {
    return this.markers.next(from, kinds, dir);
  }

  // --- view ---

  /** Rows in the view (filtered lines, or all lines). */
  get viewSize(): number {
    return this.viewIdentity ? this.lineCount : this.viewLines.size;
  }

  /** Whether a filter is active. */
  get filtered(): boolean {
    return !this.viewIdentity;
  }

  /** Changes when the view index is rebuilt (a new filter or, under one, a new search). */
  get viewGeneration(): number {
    return this.viewGen;
  }

  /** Whether the view index is complete. */
  get viewDone(): boolean {
    return this.viewDoneFlag;
  }

  /** The line at a view position. */
  viewLine(pos: number): number {
    if (this.viewIdentity) return this.firstLine + pos;
    return this.viewLines.a[this.viewLines.head + pos] ?? -1;
  }

  /**
   * The view position of a line. If the line is filtered out, the position
   * of the next shown line (`viewSize` if none); check `viewLine` to tell.
   */
  viewPosition(line: number): number {
    if (this.viewIdentity) return Math.max(0, line - this.firstLine);
    const v = this.viewLines;
    return lowerBound(v.a, v.head, v.n, line) - v.head;
  }

  // --- search ---

  /** All matches as `[line, startCol, endCol]` runs (a view; copy to keep). */
  get matches(): Int32Array {
    return this.runs.view();
  }

  /** Number of retained matches. */
  get matchCount(): number {
    return this.runs.size / 3;
  }

  /** Index of the first match on or after `line` (`matchCount` if none). */
  matchIndexAt(line: number): number {
    const r = this.runs;
    return (lowerBound(r.a, r.head, r.n, line, 3) - r.head) / 3;
  }

  /** Matches on one line as `[startCol, endCol, …]`. */
  getMatches(line: number): Int32Array {
    const r = this.runs;
    let i = lowerBound(r.a, r.head, r.n, line, 3);
    const start = i;
    while (i < r.n && r.a[i] === line) i += 3;
    if (i === start) return EMPTY;
    const out = new Int32Array(((i - start) / 3) * 2);
    for (let k = start, o = 0; k < i; k += 3) {
      out[o++] = r.a[k + 1]!;
      out[o++] = r.a[k + 2]!;
    }
    return out;
  }

  // --- applying updates ---

  /** Applies one engine update and notifies subscribers. */
  apply(u: LogUpdate): void {
    if (u.reset) this.resetAll();
    const prevLast = this.firstLine + this.lineCount - 1;
    const hadOpen = this.open !== null;
    for (const d of u.chunks) this.applyChunk(d);
    if (u.markerPatches) {
      const p = u.markerPatches;
      for (let i = 0; i < p.length; i += 3) {
        const line = p[i]!;
        const at = this.locate(line);
        if (at) at[0].markers[at[1]] = p[i + 2]!;
        this.markers.remove(line, p[i + 1]!);
        this.markers.add(line, p[i + 2]!);
      }
    }
    if (u.markerChunks) {
      for (const mc of u.markerChunks) {
        const c = this.chunks.find((x) => x.id === mc.id);
        if (!c) continue;
        if (mc.markers.buffer !== c.markers.buffer) {
          if (c.markers.length < mc.markers.length) c.markers = grow8(c.markers, mc.markers.length, 0);
          c.markers.set(mc.markers);
        }
      }
      this.markers.clear();
      for (const c of this.chunks) for (let li = 0; li < c.lines; li++) this.markers.add(c.firstLine + li, c.markers[li]!);
    }
    if (u.firstLine !== this.firstLine) this.evict(u.firstLine);
    this.firstLine = u.firstLine;
    this.lineCount = u.lineCount;
    this.open = u.open;
    // The open line's text changes with every append; never cache it.
    if (hadOpen) this.cache.delete(prevLast);
    if (u.search) this.applySearch(u.search);
    if (u.view) {
      const v = u.view;
      if (v.reset || v.gen !== this.viewGen) this.viewLines.clear();
      this.viewGen = v.gen;
      this.viewIdentity = v.identity;
      this.viewLines.pushAll(v.lines);
      // Never keep entries for evicted lines, whatever order they arrive in.
      const vl = this.viewLines;
      vl.head = lowerBound(vl.a, vl.head, vl.n, this.firstLine);
      this.viewDoneFlag = v.done;
    } else if (u.idle) {
      this.viewDoneFlag = true;
    }
    this.ingest = { bytesIngested: u.bytesIngested, bytesQueued: u.bytesQueued, idle: u.idle, ended: u.ended };
    this.notify();
  }

  /** Bumps `version` and notifies subscribers. */
  notify(): void {
    this.version++;
    for (const cb of this.listeners) cb();
  }

  private applySearch(s: NonNullable<LogUpdate["search"]>): void {
    if (s.reset || s.gen !== this.search.gen) this.runs.clear();
    this.runs.pushAll(s.runs);
    const r = this.runs;
    r.head = lowerBound(r.a, r.head, r.n, this.firstLine, 3);
    this.search = {
      gen: s.gen,
      count: s.count,
      done: s.done,
      capped: s.capped,
      searched: s.searched,
      error: s.error,
    };
  }

  private applyChunk(d: ChunkDelta): void {
    let c = this.chunks.find((x) => x.id === d.id);
    const prevLines = c?.lines ?? 0;
    if (d.shared) {
      if (!c) {
        c = { ...d, lines: 0 };
        this.chunks.push(c);
      }
      c.bytes = d.bytes;
      c.ends = d.ends;
      c.levels = d.levels;
      c.columns = d.columns;
      c.markers = d.markers;
    } else {
      if (!c) {
        c = {
          id: d.id,
          firstLine: d.firstLine,
          lines: 0,
          byteLength: 0,
          sealed: false,
          bytes: new Uint8Array(Math.max(d.byteLength, 4096)),
          ends: new Uint32Array(Math.max(d.lines, 256)),
          levels: new Uint8Array(Math.max(d.lines, 256)),
          columns: new Uint32Array(Math.max(d.lines, 256)),
          markers: new Uint8Array(Math.max(d.lines, 256)),
        };
        this.chunks.push(c);
      }
      const needBytes = d.byteOffset + d.bytes.length;
      if (needBytes > c.bytes.length) c.bytes = grow8(c.bytes, d.sealed ? needBytes : needBytes * 2, c.byteLength);
      c.bytes.set(d.bytes, d.byteOffset);
      const needLines = d.lineOffset + d.ends.length;
      if (needLines > c.ends.length) {
        const n = d.sealed ? needLines : needLines * 2;
        c.ends = grow32(c.ends, n, c.lines);
        c.columns = grow32(c.columns, n, c.lines);
        c.levels = grow8(c.levels, n, c.lines);
        c.markers = grow8(c.markers, n, c.lines);
      }
      c.ends.set(d.ends, d.lineOffset);
      c.levels.set(d.levels, d.lineOffset);
      c.columns.set(d.columns, d.lineOffset);
      c.markers.set(d.markers, d.lineOffset);
    }
    c.lines = d.lines;
    c.byteLength = d.byteLength;
    c.sealed = d.sealed;
    for (let li = prevLines; li < c.lines; li++) {
      const code = c.markers[li]!;
      if (code) this.markers.add(c.firstLine + li, code);
    }
  }

  private evict(firstLine: number): void {
    let drop = 0;
    while (drop < this.chunks.length && this.chunks[drop]!.firstLine + this.chunks[drop]!.lines <= firstLine && drop < this.chunks.length - 1) drop++;
    if (drop) this.chunks = this.chunks.slice(drop);
    this.markers.evict(firstLine);
    const r = this.runs;
    r.head = lowerBound(r.a, r.head, r.n, firstLine, 3);
    const v = this.viewLines;
    v.head = lowerBound(v.a, v.head, v.n, firstLine);
    for (const key of this.cache.keys()) if (key < firstLine) this.cache.delete(key);
  }

  private resetAll(): void {
    this.chunks = [];
    this.open = null;
    this.firstLine = 0;
    this.lineCount = 0;
    this.markers.clear();
    this.runs.clear();
    this.viewLines.clear();
    this.cache.clear();
  }

  /** Every marker of the given kinds, sorted by line (allocates; for lists). */
  listMarkers(kinds: readonly LogMarkerKind[] = MARKER_KINDS): LogMarker[] {
    const out: LogMarker[] = [];
    for (const k of kinds) for (const line of this.markers.lines(k)) {
      const m = this.getMarker(line);
      if (m) out.push(m);
    }
    return out.sort((a, b) => a.line - b.line);
  }
}

const EMPTY = new Int32Array(0);

function grow8(a: Uint8Array, n: number, keep: number): Uint8Array {
  const b = new Uint8Array(n);
  b.set(a.subarray(0, Math.min(keep, a.length, n)));
  return b;
}

function grow32(a: Uint32Array, n: number, keep: number): Uint32Array {
  const b = new Uint32Array(n);
  b.set(a.subarray(0, Math.min(keep, a.length, n)));
  return b;
}
