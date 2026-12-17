/**
 * LogViewer engine: the pure core that ingests log bytes, indexes lines,
 * sniffs levels, counts display columns, runs problem detectors, search and
 * filters. No DOM: it runs in the shipped worker (`log-engine.worker.ts`) or,
 * as a fallback, on the main thread in short slices.
 *
 * Custom worker (the LogViewer `engine` prop):
 *
 * ```ts
 * // my-log-worker.ts
 * import { attachLogEngine, createLogEngine } from "@ctrl-k/lapis-react/lib/log-engine"
 * attachLogEngine(self, createLogEngine({ parseLine: (text) => ({ level: myLevel(text) }) }))
 * ```
 */
import {
  IntList,
  LOG_LEVELS,
  MARKER_CUSTOM,
  MARKER_ERROR,
  MARKER_EXCEPTION,
  MarkerIndex,
  levelCode,
  lowerBound,
  type ChunkDelta,
  type LogCommand,
  type LogEngineOptions,
  type LogFilter,
  type LogHostMessage,
  type LogLevel,
  type LogMarkerKind,
  type LogMarkerRule,
  type LogSearchOptions,
  type LogUpdate,
  type SearchDelta,
  type ViewDelta,
} from "@ctrl-k/lapis-react/lib/log-chunk";
import {
  DETECT_ALL,
  DETECT_BUILD_FAILED,
  DETECT_ERROR,
  DETECT_EXCEPTION,
  DETECT_TEST_FAILED,
  DETECT_WARNING,
  detectMarker,
  indexOfBytes,
  isExceptionHeader,
  isStackFrame,
  measure,
  measured,
  sniffLevel,
} from "@ctrl-k/lapis-react/lib/log-detect";
import { compileQuery, searchLines, type CompiledQuery } from "@ctrl-k/lapis-react/lib/log-search";

export type * from "@ctrl-k/lapis-react/lib/log-chunk";

/** Chunk size. A chunk is sealed when full; longer lines get their own chunk. */
export const CHUNK_BYTES = 1 << 20;
const PIECE = 64 << 10;
const SEARCH_SEGMENT = 256 << 10;
const VIEW_BATCH = 8192;

/** Options for `createLogEngine`. */
export interface CreateLogEngineOptions extends LogEngineOptions {
  /**
   * `"copy"`: updates carry fresh copies of new data (transferable).
   * `"shared"`: updates carry the engine's own arrays by reference (main
   * thread fallback, or `SharedArrayBuffer` in an isolated worker).
   */
  memory?: "copy" | "shared";
  /** Allocate shared-mode arrays in `SharedArrayBuffer`s. */
  sharedArrayBuffer?: boolean;
  /**
   * Custom per-line parsing over the whole log. Decodes every line, so it is
   * much slower than the built-in byte sniff; use it in a custom worker.
   */
  parseLine?: (text: string) => { level?: LogLevel | null } | null | undefined;
  /** Bytes per chunk (tests only). */
  chunkBytes?: number;
}

/** The engine core. Drive it with `step` and read changes with `flush`. */
export interface LogEngine {
  /** Queues bytes or text. Work happens in `step`. */
  append(data: string | Uint8Array): void;
  /** Marks the end of input: an unterminated last line becomes a full line. */
  end(): void;
  /** Drops all lines, search results and markers. */
  clear(): void;
  setOptions(options: LogEngineOptions): void;
  /** Starts a search (cancelling the previous one). `null` clears it. Returns the generation. */
  search(query: string | null, options?: LogSearchOptions): number;
  setFilter(filter: LogFilter | null): void;
  /** Does up to `budgetMs` of work. Returns whether work remains. */
  step(budgetMs: number): boolean;
  /** Whether work remains. */
  readonly busy: boolean;
  /** Changes since the last flush (`ack`/`idle` are left for the host to set). */
  flush(): LogUpdate;
  /** Retained line count (closed lines plus an open last line). */
  readonly lineCount: number;
  readonly firstLine: number;
  /** Markers per kind, for lookups inside the engine. */
  readonly markers: MarkerIndex;
}

interface Chunk {
  id: number;
  firstLine: number;
  bytes: Uint8Array;
  len: number;
  /** Start of the open (unterminated) line. */
  scan: number;
  /** No `\n` in `[scan, searched)`. */
  searched: number;
  lines: number;
  ends: Uint32Array;
  levels: Uint8Array;
  columns: Uint32Array;
  markers: Uint8Array;
  sealed: boolean;
  sentBytes: number;
  sentLines: number;
  sentSealed: boolean;
  dirty: boolean;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function detectorMask(d: LogEngineOptions["detectors"]): number {
  if (d === undefined || d === true) return DETECT_ALL;
  if (d === false) return 0;
  const bits: Record<LogMarkerKind, number> = {
    warning: DETECT_WARNING,
    error: DETECT_ERROR,
    exception: DETECT_EXCEPTION,
    "test-failed": DETECT_TEST_FAILED,
    "build-failed": DETECT_BUILD_FAILED,
    custom: 0,
  };
  return d.reduce((m, k) => m | bits[k], 0);
}

type Rule = { bytes: Uint8Array; re: null } | { bytes: null; re: RegExp };

function compileRules(rules: readonly LogMarkerRule[] | undefined): Rule[] {
  const enc = new TextEncoder();
  return (rules ?? []).slice(0, 255 - MARKER_CUSTOM).map((r) =>
    typeof r.match === "string"
      ? { bytes: enc.encode(r.match), re: null }
      : { bytes: null, re: new RegExp(r.match.source, r.match.flags.replace(/[gy]/g, "")) },
  );
}

/** Creates an engine core. */
export function createLogEngine(options: CreateLogEngineOptions = {}): LogEngine {
  const shared = options.memory === "shared";
  const useSab = shared && options.sharedArrayBuffer === true && typeof SharedArrayBuffer === "function";
  const parseLine = options.parseLine;
  let chunkBytes = options.chunkBytes ?? CHUNK_BYTES;
  let opts: LogEngineOptions = {};
  let mask = DETECT_ALL;
  let rules: Rule[] = [];
  let lineCap = Infinity;
  let byteCap = chunkBytes;
  let maxMatches = 1_000_000;

  const u8 = (n: number) => (useSab ? new Uint8Array(new SharedArrayBuffer(n)) : new Uint8Array(n));
  const u32 = (n: number) =>
    useSab ? new Uint32Array(new SharedArrayBuffer(n * 4)) : new Uint32Array(n);

  const enc = new TextEncoder();
  const dec = new TextDecoder("utf-8", { ignoreBOM: true });

  // Input queue. `null` marks end of input.
  let queue: (Uint8Array | null)[] = [];
  let queueHead = 0;
  let queueOffset = 0;
  let queuedBytes = 0;
  let pendingSurrogate = "";
  let atStart = true;
  // The end of input was ingested and nothing was appended since.
  let ended = false;
  let bytesIngested = 0;

  let chunks: Chunk[] = [];
  let nextChunkId = 0;
  let firstLine = 0;
  let reset = false;
  let retainedBytes = 0;
  const markers = new MarkerIndex();
  let patches: number[] = [];
  let markerChunks: Set<Chunk> | null = null;
  /** Header line waiting for a stack frame to become an exception. */
  let headerLine = -1;
  /** Last line of a stack trace (exception line or frame), for continuation frames. */
  let traceLine = -1;
  let rescan: { chunk: number; headerLine: number; traceLine: number } | null = null;

  // Search.
  let sGen = 0;
  let sQuery: CompiledQuery | null = null;
  let sError: string | null = null;
  const sRuns = new IntList(3 * 1024);
  let sSent = 0;
  let sCount = 0;
  let sCursor = 0;
  let sCapped = false;
  let sReset = false;
  let sChanged = false;

  // View.
  let vGen = 0;
  let vActive = false;
  let vLevels = 0x7f;
  let vOnlyMatches = false;
  let vContext = 0;
  let vCursor = 0;
  let vLast = -1;
  let vAfter = 0;
  let vMatchPtr = 0;
  let vPending = new IntList(1024);
  let vReset = false;
  let vChanged = false;
  let vFilter: LogFilter | null = null;

  function newChunk(capacity: number, first: number, lines = 1024): Chunk {
    const c: Chunk = {
      id: nextChunkId++,
      firstLine: first,
      bytes: u8(capacity),
      len: 0,
      scan: 0,
      searched: 0,
      lines: 0,
      ends: u32(lines),
      levels: u8(lines),
      columns: u32(lines),
      markers: u8(lines),
      sealed: false,
      sentBytes: 0,
      sentLines: 0,
      sentSealed: false,
      dirty: true,
    };
    chunks.push(c);
    return c;
  }

  function tail(): Chunk {
    return chunks[chunks.length - 1] ?? newChunk(chunkBytes, firstLine);
  }

  function growLines(c: Chunk) {
    const n = c.ends.length * 2;
    const ends = u32(n);
    ends.set(c.ends);
    const levels = u8(n);
    levels.set(c.levels);
    const columns = u32(n);
    columns.set(c.columns);
    const mk = u8(n);
    mk.set(c.markers);
    c.ends = ends;
    c.levels = levels;
    c.columns = columns;
    c.markers = mk;
  }

  const closedEnd = () => {
    const t = chunks[chunks.length - 1];
    return t ? t.firstLine + t.lines : firstLine;
  };

  function chunkOf(line: number): Chunk | undefined {
    let lo = 0;
    let hi = chunks.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >>> 1;
      if (chunks[m]!.firstLine <= line) lo = m;
      else hi = m - 1;
    }
    const c = chunks[lo];
    return c && line >= c.firstLine && line < c.firstLine + c.lines ? c : undefined;
  }

  // Marker code for a closed line (and exception look-behind).
  function markLine(c: Chunk, li: number, vs: number, ve: number, level: number, hints: number): number {
    const b = c.bytes;
    let code = mask ? detectMarker(b, vs, ve, level, hints, mask) : 0;
    const abs = c.firstLine + li;
    if (mask & DETECT_EXCEPTION) {
      if ((headerLine === abs - 1 || traceLine === abs - 1) && isStackFrame(b, vs, ve)) {
        if (headerLine === abs - 1) upgrade(headerLine);
        traceLine = abs;
        // Continuation frames get no marker of their own, even with an ERROR prefix.
        if (code <= MARKER_ERROR) code = 0;
      } else {
        traceLine = code === MARKER_EXCEPTION ? abs : -1;
      }
      headerLine = code < MARKER_EXCEPTION && isExceptionHeader(b, vs, ve, hints) ? abs : -1;
    }
    for (let r = 0; r < rules.length; r++) {
      const rule = rules[r]!;
      const hit = rule.re
        ? rule.re.test(dec.decode(b.subarray(vs, ve)))
        : rule.bytes.length > 0 && indexOfBytes(b, vs, ve, rule.bytes) >= 0;
      if (hit) {
        code = MARKER_CUSTOM + r;
        break;
      }
    }
    return code;
  }

  function upgrade(line: number) {
    const c = chunkOf(line);
    if (!c) return;
    const li = line - c.firstLine;
    const old = c.markers[li]!;
    if (old >= MARKER_EXCEPTION) return;
    c.markers[li] = MARKER_EXCEPTION;
    markers.remove(line, old);
    markers.add(line, MARKER_EXCEPTION);
    patches.push(line, old, MARKER_EXCEPTION);
  }

  function closeLine(c: Chunk, s: number, nl: number) {
    const b = c.bytes;
    const ve = nl > s && b[nl - 1] === 13 ? nl - 1 : nl;
    measure(b, s, ve);
    const cols = measured.columns;
    const vs = measured.visibleStart;
    const hints = measured.hints;
    let level = sniffLevel(b, vs, ve);
    if (parseLine) {
      const r = parseLine(dec.decode(b.subarray(vs, ve)));
      if (r && r.level) level = levelCode(r.level);
    }
    if (c.lines === c.ends.length) growLines(c);
    const li = c.lines;
    c.ends[li] = nl;
    c.levels[li] = level;
    c.columns[li] = cols;
    const code = markLine(c, li, vs, ve, level, hints);
    c.markers[li] = code;
    c.lines++;
    if (code) markers.add(c.firstLine + li, code);
    c.dirty = true;
  }

  function scanTail(): void {
    for (;;) {
      const c = tail();
      const view = c.bytes.subarray(0, c.len);
      let s = c.scan;
      let from = Math.max(s, c.searched);
      let rolled = false;
      for (;;) {
        const nl = view.indexOf(10, from);
        if (nl < 0) break;
        closeLine(c, s, nl);
        s = from = nl + 1;
        c.scan = s;
        if (c.lines >= lineCap && s < c.len) {
          rollover();
          rolled = true;
          break;
        }
      }
      if (!rolled) {
        c.scan = s;
        c.searched = c.len;
        return;
      }
    }
  }

  // Seals the tail chunk and moves its open line (and any unscanned bytes)
  // into a new chunk. A line filling a whole chunk grows the chunk instead.
  function rollover(): void {
    const t = tail();
    if (t.scan === 0) {
      const bigger = u8(t.bytes.length * 2);
      bigger.set(t.bytes.subarray(0, t.len));
      t.bytes = bigger;
      t.dirty = true;
      return;
    }
    const rest = t.len - t.scan;
    const n = newChunk(Math.max(chunkBytes, rest * 2), t.firstLine + t.lines);
    n.bytes.set(t.bytes.subarray(t.scan, t.len));
    n.len = rest;
    n.searched = Math.max(0, t.searched - t.scan);
    t.len = t.scan;
    t.searched = t.len;
    t.sealed = true;
    t.dirty = true;
    if (t.sentBytes > t.len) t.sentBytes = t.len;
    retainedBytes = chunks.reduce((sum, c) => sum + c.len, 0);
    evict();
  }

  function evict(): void {
    const maxLines = opts.maxLines;
    const maxBytes = opts.maxBytes;
    if (maxLines === undefined && maxBytes === undefined) return;
    let dropped = 0;
    while (chunks.length - dropped > 1) {
      const c = chunks[dropped]!;
      if (!c.sealed) break;
      const keptLines = closedEnd() - (c.firstLine + c.lines);
      const keptBytes = retainedBytes - c.len;
      const overLines = maxLines !== undefined && keptLines >= maxLines;
      const overBytes = maxBytes !== undefined && keptBytes >= maxBytes;
      if (!overLines && !overBytes) break;
      retainedBytes -= c.len;
      dropped++;
    }
    if (!dropped) return;
    chunks = chunks.slice(dropped);
    firstLine = chunks[0]!.firstLine;
    markers.evict(firstLine);
    sRuns.head = lowerBound(sRuns.a, sRuns.head, sRuns.n, firstLine, 3);
    if (sSent < sRuns.head) sSent = sRuns.head;
    if (vMatchPtr * 3 < sRuns.head) vMatchPtr = sRuns.head / 3;
    if (sCursor < firstLine) sCursor = firstLine;
    if (vCursor < firstLine) vCursor = firstLine;
    if (headerLine < firstLine) headerLine = -1;
    if (traceLine < firstLine) traceLine = -1;
    // View entries found since the last flush may already be gone.
    vPending.head = lowerBound(vPending.a, vPending.head, vPending.n, firstLine);
  }

  function ingest(deadline: number): void {
    while (queueHead < queue.length && now() < deadline) {
      const item = queue[queueHead]!;
      if (item === null) {
        ended = true;
        // End of input: close an open last line.
        const t = chunks[chunks.length - 1];
        if (t && t.len > t.scan) {
          if (t.len === t.bytes.length) rollover();
          const c = tail();
          c.bytes[c.len] = 10;
          c.len++;
          // The synthetic \n is not part of the input but keeps the format uniform.
          scanTail();
        }
        queueHead++;
        continue;
      }
      ended = false;
      const piece = item.subarray(queueOffset, queueOffset + PIECE);
      let p = 0;
      while (p < piece.length) {
        let t = tail();
        const cap = Math.min(t.bytes.length, t.sealed ? 0 : t.scan === 0 ? t.bytes.length : byteCap);
        if (t.len >= cap || (t.lines >= lineCap && t.scan > 0)) {
          rollover();
          t = tail();
          continue;
        }
        const n = Math.min(cap - t.len, piece.length - p);
        t.bytes.set(piece.subarray(p, p + n), t.len);
        t.len += n;
        t.dirty = true;
        p += n;
        retainedBytes += n;
        scanTail();
      }
      queueOffset += piece.length;
      queuedBytes -= piece.length;
      bytesIngested += piece.length;
      if (queueOffset >= item.length) {
        queueHead++;
        queueOffset = 0;
      }
    }
    if (queueHead === queue.length) {
      queue = [];
      queueHead = 0;
    }
  }

  // --- search ---

  function searchStep(deadline: number): void {
    const end = closedEnd();
    while (sQuery && !sCapped && sCursor < end && now() < deadline) {
      const c = chunkOf(sCursor);
      if (!c) {
        sCursor = end;
        break;
      }
      const from = sCursor - c.firstLine;
      const s = from === 0 ? 0 : c.ends[from - 1]! + 1;
      let to = from + 1;
      while (to < c.lines && c.ends[to]! - s < SEARCH_SEGMENT) to++;
      const before = sRuns.size;
      const max = before / 3 + (maxMatches - sCount);
      sCapped = searchLines(c, from, to, sQuery, sRuns, max);
      sCount += (sRuns.size - before) / 3;
      sCursor = c.firstLine + to;
      sChanged = true;
    }
  }

  // --- view ---

  function viewStep(deadline: number): void {
    if (!vActive) return;
    const useMatches = vOnlyMatches && sQuery !== null;
    // Only lines the search has covered can be judged by matches.
    const end = useMatches && !sCapped ? Math.min(closedEnd(), sCursor) : closedEnd();
    while (vCursor < end && now() < deadline) {
      const c = chunkOf(vCursor);
      if (!c) break;
      const stop = Math.min(end, c.firstLine + c.lines, vCursor + VIEW_BATCH);
      const runs = sRuns.a;
      for (let line = vCursor; line < stop; line++) {
        let ok = (vLevels & (1 << c.levels[line - c.firstLine]!)) !== 0;
        if (ok && useMatches) {
          while (vMatchPtr * 3 < sRuns.n && runs[vMatchPtr * 3]! < line) vMatchPtr++;
          ok = vMatchPtr * 3 < sRuns.n && runs[vMatchPtr * 3] === line;
        }
        if (ok) {
          for (let l = Math.max(vLast + 1, line - vContext, firstLine); l <= line; l++) vPending.push(l);
          vLast = line;
          vAfter = vContext;
        } else if (vAfter > 0) {
          vPending.push(line);
          vLast = line;
          vAfter--;
        }
      }
      vCursor = stop;
      vChanged = true;
    }
  }

  function resetView(): void {
    vGen++;
    vReset = true;
    vChanged = true;
    vPending = new IntList(1024);
    vCursor = firstLine;
    vLast = -1;
    vAfter = 0;
    vMatchPtr = sRuns.head / 3;
    const f = vFilter;
    const levels = f?.levels;
    let bits = 0x7f;
    if (levels && levels.length) {
      bits = 0;
      for (const l of levels) bits |= 1 << levelCode(l);
    }
    vLevels = bits;
    vOnlyMatches = !!f?.onlyMatches;
    vContext = Math.max(0, Math.floor(f?.context ?? 0));
    vActive = bits !== 0x7f || (vOnlyMatches && sQuery !== null);
  }

  // --- marker rescan after a rule change ---

  function rescanStep(deadline: number): void {
    const ingestHeader = headerLine;
    const ingestTrace = traceLine;
    while (rescan && now() < deadline) {
      const c = chunks[rescan.chunk];
      if (!c) {
        rescan = null;
        break;
      }
      headerLine = rescan.headerLine;
      traceLine = rescan.traceLine;
      for (let li = 0; li < c.lines; li++) {
        const s = li === 0 ? 0 : c.ends[li - 1]! + 1;
        const nl = c.ends[li]!;
        const ve = nl > s && c.bytes[nl - 1] === 13 ? nl - 1 : nl;
        measure(c.bytes, s, ve);
        const code = markLine(c, li, measured.visibleStart, ve, c.levels[li]!, measured.hints);
        c.markers[li] = code;
        if (code) markers.add(c.firstLine + li, code);
      }
      (markerChunks ??= new Set()).add(c);
      c.dirty = true;
      rescan.headerLine = headerLine;
      rescan.traceLine = traceLine;
      rescan.chunk++;
    }
    headerLine = ingestHeader;
    traceLine = ingestTrace;
  }

  function startRescan(): void {
    markers.clear();
    patches = [];
    for (const c of chunks) c.markers.fill(0, 0, c.lines);
    headerLine = -1;
    traceLine = -1;
    rescan = chunks.length ? { chunk: 0, headerLine: -1, traceLine: -1 } : null;
  }

  // --- options ---

  function setOptions(o: LogEngineOptions): void {
    const prev = opts;
    opts = { ...opts, ...o };
    mask = detectorMask(opts.detectors);
    maxMatches = opts.maxMatches ?? 1_000_000;
    lineCap = opts.maxLines !== undefined ? Math.max(64, Math.ceil(opts.maxLines / 8)) : Infinity;
    byteCap =
      opts.maxBytes !== undefined ? Math.min(chunkBytes, Math.max(4096, Math.ceil(opts.maxBytes / 8))) : chunkBytes;
    if ("markers" in o || "detectors" in o) {
      rules = compileRules(opts.markers);
      const changed =
        JSON.stringify(ruleKey(prev.markers)) !== JSON.stringify(ruleKey(opts.markers)) ||
        detectorMask(prev.detectors) !== mask;
      if (changed && closedEnd() > firstLine) startRescan();
    }
    evict();
  }

  setOptions(options);

  const engine: LogEngine = {
    append(data) {
      let bytes: Uint8Array;
      if (typeof data === "string") {
        let text = pendingSurrogate + data;
        pendingSurrogate = "";
        const last = text.charCodeAt(text.length - 1);
        if (last >= 0xd800 && last <= 0xdbff) {
          pendingSurrogate = text.slice(-1);
          text = text.slice(0, -1);
        }
        bytes = enc.encode(text);
      } else {
        bytes = data;
      }
      if (atStart && bytes.length) {
        atStart = false;
        if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) bytes = bytes.subarray(3);
      }
      if (!bytes.length) return;
      queue.push(bytes);
      queuedBytes += bytes.length;
    },
    end() {
      if (pendingSurrogate) {
        queue.push(enc.encode(pendingSurrogate));
        pendingSurrogate = "";
      }
      queue.push(null);
    },
    clear() {
      queue = [];
      queueHead = queueOffset = queuedBytes = 0;
      pendingSurrogate = "";
      atStart = true;
      ended = false;
      bytesIngested = 0;
      chunks = [];
      firstLine = 0;
      retainedBytes = 0;
      markers.clear();
      patches = [];
      markerChunks = null;
      headerLine = -1;
      traceLine = -1;
      rescan = null;
      reset = true;
      sRuns.clear();
      sSent = sCount = sCursor = 0;
      sCapped = false;
      sReset = sChanged = sQuery !== null || sError !== null;
      resetView();
    },
    setOptions,
    search(query, o) {
      sGen++;
      sRuns.clear();
      sSent = 0;
      sCount = 0;
      sCursor = firstLine;
      sCapped = false;
      sReset = true;
      sChanged = true;
      sError = null;
      sQuery = null;
      if (query) {
        const q = compileQuery(query, o);
        if (q && "error" in q) sError = q.error;
        else sQuery = q;
      }
      if (vOnlyMatches || vActive) resetView();
      return sGen;
    },
    setFilter(filter) {
      vFilter = filter;
      resetView();
    },
    get busy() {
      const end = closedEnd();
      return (
        queueHead < queue.length ||
        rescan !== null ||
        (sQuery !== null && !sCapped && sCursor < end) ||
        (vActive && vCursor < end && !(vOnlyMatches && sQuery && !sCapped && vCursor >= sCursor))
      );
    },
    step(budgetMs) {
      const deadline = now() + budgetMs;
      // Round-robin so search and filters keep up with a busy stream.
      do {
        const slice = Math.min(deadline, now() + Math.max(1, budgetMs / 3));
        ingest(slice);
        rescanStep(Math.min(deadline, now() + 2));
        searchStep(Math.min(deadline, now() + Math.max(1, budgetMs / 3)));
        viewStep(Math.min(deadline, now() + Math.max(1, budgetMs / 3)));
      } while (engine.busy && now() < deadline);
      return engine.busy;
    },
    flush() {
      const deltas: ChunkDelta[] = [];
      for (const c of chunks) {
        if (!c.dirty) continue;
        if (shared) {
          deltas.push({
            id: c.id,
            firstLine: c.firstLine,
            lines: c.lines,
            byteLength: c.len,
            sealed: c.sealed,
            shared: true,
            byteOffset: 0,
            bytes: c.bytes,
            lineOffset: 0,
            ends: c.ends,
            levels: c.levels,
            columns: c.columns,
            markers: c.markers,
          });
        } else {
          const lo = c.sentLines;
          deltas.push({
            id: c.id,
            firstLine: c.firstLine,
            lines: c.lines,
            byteLength: c.len,
            sealed: c.sealed,
            shared: false,
            byteOffset: c.sentBytes,
            bytes: c.bytes.slice(c.sentBytes, c.len),
            lineOffset: lo,
            ends: c.ends.slice(lo, c.lines),
            levels: c.levels.slice(lo, c.lines),
            columns: c.columns.slice(lo, c.lines),
            markers: c.markers.slice(lo, c.lines),
          });
        }
        c.sentBytes = c.len;
        c.sentLines = c.lines;
        c.sentSealed = c.sealed;
        c.dirty = false;
      }
      const t = chunks[chunks.length - 1];
      let open: LogUpdate["open"] = null;
      if (t && t.len > t.scan) {
        const ve = t.bytes[t.len - 1] === 13 ? t.len - 1 : t.len;
        measure(t.bytes, t.scan, ve);
        open = { level: sniffLevel(t.bytes, measured.visibleStart, ve), columns: measured.columns };
      }
      let search: SearchDelta | null = null;
      if (sChanged) {
        const runs = sRuns.a.slice(Math.max(sSent, sRuns.head), sRuns.n);
        sSent = sRuns.n;
        const end = closedEnd();
        search = {
          gen: sGen,
          reset: sReset,
          runs,
          count: sCount,
          done: !sQuery || sCapped || sCursor >= end,
          capped: sCapped,
          searched: sCursor,
          error: sError,
        };
        sReset = false;
        sChanged = false;
      }
      let view: ViewDelta | null = null;
      if (vChanged) {
        view = {
          gen: vGen,
          reset: vReset,
          identity: !vActive,
          lines: vPending.view().slice(),
          done: !engine.busy,
        };
        vPending.clear();
        vReset = false;
        vChanged = false;
      }
      let mc: LogUpdate["markerChunks"] = null;
      if (markerChunks && !rescan) {
        mc = [...markerChunks].map((c) => ({ id: c.id, markers: shared ? c.markers : c.markers.slice(0, c.lines) }));
        markerChunks = null;
      }
      const u: LogUpdate = {
        ack: 0,
        idle: false,
        reset,
        firstLine,
        lineCount: closedEnd() - firstLine + (open ? 1 : 0),
        open,
        chunks: deltas,
        markerPatches: patches.length ? Int32Array.from(patches) : null,
        markerChunks: mc,
        search,
        view,
        bytesIngested,
        bytesQueued: queuedBytes,
        ended,
      };
      reset = false;
      patches = [];
      return u;
    },
    get lineCount() {
      const t = chunks[chunks.length - 1];
      return closedEnd() - firstLine + (t && t.len > t.scan ? 1 : 0);
    },
    get firstLine() {
      return firstLine;
    },
    markers,
  };
  return engine;
}

function ruleKey(rules: readonly LogMarkerRule[] | undefined) {
  return (rules ?? []).map((r) => [
    typeof r.match === "string" ? r.match : `/${r.match.source}/${r.match.flags}`,
    r.label,
  ]);
}

/** Buffers to transfer with an update (copy mode only). */
export function updateTransfer(u: LogUpdate): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const add = (a: { buffer: ArrayBufferLike }) => {
    if (a.buffer instanceof ArrayBuffer && a.buffer.byteLength) out.push(a.buffer);
  };
  for (const c of u.chunks) {
    if (c.shared) continue;
    add(c.bytes);
    add(c.ends);
    add(c.levels);
    add(c.columns);
    add(c.markers);
  }
  if (u.search) add(u.search.runs);
  if (u.view) add(u.view.lines);
  if (u.markerPatches) add(u.markerPatches);
  return [...new Set(out)];
}

/** Options for the scheduling host around an engine. */
export interface LogEngineHostOptions {
  /** Work per slice: 8 ms on the main thread, longer in a worker. */
  sliceMs?: number;
  /** Minimum time between updates (one frame). */
  frameMs?: number;
}

/** Runs an engine in time slices and posts batched updates. */
export interface LogEngineHost {
  receive(cmd: LogCommand): void;
  destroy(): void;
}

/**
 * Wraps an engine with the command protocol: applies commands, runs `step`
 * in slices, reads transferred streams, and posts at most one update per
 * frame (plus one whenever it goes idle, so clients can await settling).
 */
export function createLogEngineHost(
  engine: LogEngine,
  post: (msg: LogHostMessage, transfer: Transferable[]) => void,
  { sliceMs = 8, frameMs = 16 }: LogEngineHostOptions = {},
): LogEngineHost {
  let ack = 0;
  let loading = 0;
  let scheduled = false;
  let destroyed = false;
  let lastFlush = 0;
  let loadGen = 0;
  const readers = new Set<ReadableStreamDefaultReader<Uint8Array>>();
  let channel: MessageChannel | null = null;

  const schedule = () => {
    if (scheduled || destroyed) return;
    scheduled = true;
    if (typeof MessageChannel === "function" && typeof window !== "undefined" && !isJsdom()) {
      if (!channel) {
        channel = new MessageChannel();
        channel.port1.onmessage = tick;
      }
      channel.port2.postMessage(0);
    } else {
      setTimeout(tick, 0);
    }
  };

  const flush = (idle: boolean) => {
    const u = engine.flush();
    u.ack = ack;
    u.idle = idle;
    lastFlush = now();
    post({ t: "update", u }, updateTransfer(u));
  };

  function tick() {
    scheduled = false;
    if (destroyed) return;
    const more = engine.step(sliceMs);
    const idle = !more && loading === 0;
    if (!more || now() - lastFlush >= frameMs) flush(idle);
    if (more) schedule();
  }

  async function load(stream: ReadableStream<Uint8Array>) {
    const gen = loadGen;
    const reader = stream.getReader();
    readers.add(reader);
    loading++;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (destroyed || gen !== loadGen) return;
        if (done) break;
        engine.append(value);
        schedule();
      }
      engine.end();
    } catch (error) {
      if (!destroyed && gen === loadGen) {
        post({ t: "error", message: error instanceof Error ? error.message : String(error) }, []);
      }
    } finally {
      readers.delete(reader);
      loading--;
      schedule();
    }
  }

  return {
    receive(cmd) {
      if (destroyed) return;
      ack++;
      switch (cmd.t) {
        case "append":
          engine.append(cmd.data);
          break;
        case "end":
          engine.end();
          break;
        case "load":
          void load(cmd.stream);
          break;
        case "clear":
          loadGen++;
          for (const r of readers) void r.cancel().catch(() => {});
          engine.clear();
          break;
        case "search":
          engine.search(cmd.query, cmd.options);
          break;
        case "filter":
          engine.setFilter(cmd.filter);
          break;
        case "options":
          engine.setOptions(cmd.options);
          break;
      }
      schedule();
    },
    destroy() {
      destroyed = true;
      loadGen++;
      for (const r of readers) void r.cancel().catch(() => {});
      channel?.port1.close();
    },
  };
}

function isJsdom(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

/** The worker-like scope `attachLogEngine` listens on. */
export interface LogEngineScope {
  postMessage(message: unknown, transfer: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
}

/**
 * Serves an engine over a worker's message port. The shipped worker is just
 * `attachLogEngine(self, createLogEngine(...))`; custom workers do the same.
 */
export function attachLogEngine(scope: LogEngineScope, engine?: LogEngine): LogEngineHost {
  const isolated =
    typeof crossOriginIsolated !== "undefined" && crossOriginIsolated && typeof SharedArrayBuffer === "function";
  const e = engine ?? createLogEngine(isolated ? { memory: "shared", sharedArrayBuffer: true } : {});
  const host = createLogEngineHost(e, (msg, transfer) => scope.postMessage(msg, transfer), {
    sliceMs: 16,
    frameMs: 16,
  });
  scope.addEventListener("message", (event) => host.receive(event.data as LogCommand));
  scope.postMessage({ t: "ready" } satisfies LogHostMessage, []);
  return host;
}

/** Level name for a level code (re-exported for convenience). */
export const levelName = (code: number): LogLevel | null => LOG_LEVELS[code] ?? null;
