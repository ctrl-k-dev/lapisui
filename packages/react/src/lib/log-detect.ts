/**
 * Per-line detection on UTF-8 bytes, for the LogViewer engine: display
 * columns, level sniff and the built-in problem detectors. Nothing here
 * decodes text, so it runs over every line at ingest.
 */
import {
  COL_CR,
  COL_MASK,
  COL_NON_ASCII,
  MARKER_BUILD_FAILED,
  MARKER_ERROR,
  MARKER_EXCEPTION,
  MARKER_TEST_FAILED,
  MARKER_WARNING,
} from "@ctrl-k/lapis-react/lib/log-chunk";

/** Hints from `measure`, used to skip detectors that cannot match. */
export const HINT_FAIL = 1; // "ai" / "AI": fail, FAIL, failed
export const HINT_EXIT = 2; // "xi": exit, exited
export const HINT_ERR = 4; // "rr" / "RR": error, ERROR, ERR
export const HINT_EXC = 8; // "pt" / "PT": exception

/** Results of the last `measure` call (module scratch, no allocation). */
export const measured = { columns: 0, visibleStart: 0, hints: 0 };

const ESC = 27;

/** Skips one escape sequence starting at `i` (`b[i]` is ESC). */
export function skipEscape(b: Uint8Array, i: number, e: number): number {
  const n = b[i + 1];
  if (n === 91) {
    // CSI: parameters, then a final byte in 0x40–0x7E.
    i += 2;
    while (i < e) {
      const c = b[i]!;
      if (c >= 0x40 && c <= 0x7e) return i + 1;
      i++;
    }
    return e;
  }
  if (n === 93) {
    // OSC: ends at BEL or ESC \.
    i += 2;
    while (i < e) {
      const c = b[i]!;
      if (c === 7) return i + 1;
      if (c === ESC && b[i + 1] === 92) return i + 2;
      i++;
    }
    return e;
  }
  return Math.min(i + 2, e);
}

/**
 * Scans a line's bytes `[s, ve)` (`ve` excludes `\n` and a CRLF `\r`).
 * Sets `measured.columns` (tabs to 8, escapes skipped, one column per code
 * point, `COL_NON_ASCII` / `COL_CR` flags), `measured.visibleStart` (after
 * the last `\r`) and `measured.hints`.
 */
export function measure(b: Uint8Array, s: number, ve: number): void {
  let cols = 0;
  let flags = 0;
  let hints = 0;
  let vs = s;
  let prev = 0;
  let i = s;
  while (i < ve) {
    const c = b[i]!;
    if (c >= 32 && c < 127) {
      cols++;
      const lo = c | 32;
      const plo = prev | 32;
      if (lo === 105) {
        if (plo === 97) hints |= HINT_FAIL;
        else if (plo === 120) hints |= HINT_EXIT;
      } else if (lo === 114 && plo === 114) hints |= HINT_ERR;
      else if (lo === 116 && plo === 112) hints |= HINT_EXC;
      prev = c;
      i++;
    } else if (c === 9) {
      cols = (cols + 8) & ~7;
      prev = 0;
      i++;
    } else if (c === ESC) {
      i = skipEscape(b, i, ve);
    } else if (c === 13) {
      cols = 0;
      flags = (flags & ~COL_NON_ASCII) | COL_CR;
      vs = i + 1;
      prev = 0;
      i++;
    } else if (c >= 128) {
      // Count code points: every byte that is not a continuation byte.
      if ((c & 0xc0) !== 0x80) cols++;
      flags |= COL_NON_ASCII;
      prev = 0;
      i++;
    } else {
      // Other C0 controls and DEL take no columns.
      prev = 0;
      i++;
    }
  }
  measured.columns = (Math.min(cols, COL_MASK) | flags) >>> 0;
  measured.visibleStart = vs;
  measured.hints = hints;
}

const isDigit = (c: number | undefined) => c !== undefined && c >= 48 && c <= 57;
const isLetter = (c: number | undefined) =>
  c !== undefined && ((c >= 65 && c <= 90) || (c >= 97 && c <= 122));
const isWord = (c: number | undefined) => isLetter(c) || isDigit(c) || c === 95;
const isIdent = (c: number | undefined) => isWord(c) || c === 46 || c === 36;

const enc = /* @__PURE__ */ new TextEncoder();
const lit = (s: string) => enc.encode(s);

/** Whether `b[i…]` starts with `p`, within `e`. */
export function startsWith(b: Uint8Array, i: number, e: number, p: Uint8Array): boolean {
  if (i + p.length > e) return false;
  for (let k = 0; k < p.length; k++) if (b[i + k] !== p[k]) return false;
  return true;
}

/** First position of `p` in `b[s, e)`, or -1. */
export function indexOfBytes(b: Uint8Array, s: number, e: number, p: Uint8Array): number {
  const first = p[0];
  const last = e - p.length;
  for (let i = s; i <= last; i++) {
    if (b[i] !== first) continue;
    let k = 1;
    while (k < p.length && b[i + k] === p[k]) k++;
    if (k === p.length) return i;
  }
  return -1;
}

/**
 * Where the message starts: after leading spaces, escape sequences and one
 * ISO-8601 timestamp (`2024-01-02T03:04:05Z` or `2024-01-02 03:04:05.123`).
 */
export function contentStart(b: Uint8Array, s: number, e: number): number {
  let i = skipBlank(b, s, e);
  if (
    i + 10 < e &&
    isDigit(b[i]) &&
    isDigit(b[i + 3]) &&
    b[i + 4] === 45 &&
    b[i + 7] === 45 &&
    (b[i + 10] === 84 || b[i + 10] === 32)
  ) {
    let j = i + 11;
    while (j < e && b[j] !== 32 && b[j] !== 9) j++;
    i = skipBlank(b, j, e);
  }
  return i;
}

function skipBlank(b: Uint8Array, i: number, e: number): number {
  while (i < e) {
    const c = b[i];
    if (c === 32 || c === 9) i++;
    else if (c === ESC) i = skipEscape(b, i, e);
    else break;
  }
  return i;
}

// Level words, matched case-insensitively once a token qualifies.
function levelWord(b: Uint8Array, p: number, q: number): number {
  const len = q - p;
  const c0 = b[p]! | 32;
  const eq = (w: string) => {
    if (w.length !== len) return false;
    for (let k = 0; k < len; k++) if ((b[p + k]! | 32) !== w.charCodeAt(k)) return false;
    return true;
  };
  switch (c0) {
    case 101:
      return eq("error") || eq("err") ? 5 : 0;
    case 119:
      return eq("warn") || eq("warning") ? 4 : 0;
    case 105:
      return eq("info") ? 3 : 0;
    case 110:
      return eq("notice") ? 3 : 0;
    case 100:
      return eq("debug") ? 2 : 0;
    case 116:
      return eq("trace") ? 1 : 0;
    case 118:
      return eq("verbose") ? 1 : 0;
    case 102:
      return eq("fatal") ? 6 : 0;
    case 99:
      return eq("critical") || eq("crit") ? 6 : 0;
    case 112:
      return eq("panic") ? 6 : 0;
    default:
      return 0;
  }
}

// Level from a logfmt / JSON value: by prefix, case-insensitive.
function levelValue(b: Uint8Array, i: number, e: number): number {
  if (isDigit(b[i])) {
    // pino numeric levels.
    let n = 0;
    while (i < e && isDigit(b[i])) n = n * 10 + b[i++]! - 48;
    return n >= 60 ? 6 : n >= 50 ? 5 : n >= 40 ? 4 : n >= 30 ? 3 : n >= 20 ? 2 : n >= 10 ? 1 : 0;
  }
  let q = i;
  while (q < e && isLetter(b[q])) q++;
  if (q - i < 1) return 0;
  const w = levelWord(b, i, q);
  if (w) return w;
  const c = b[i]! | 32;
  // Single letters and other spellings: e, w, i, d, t, f, "emerg", "alert".
  if (q - i === 1) return c === 101 ? 5 : c === 119 ? 4 : c === 105 ? 3 : c === 100 ? 2 : c === 116 ? 1 : c === 102 ? 6 : 0;
  if (c === 101 && (b[i + 1]! | 32) === 109) return 6; // emerg
  if (c === 97 && (b[i + 1]! | 32) === 108) return 6; // alert
  return 0;
}

// A byte that can appear in a file path token: letters, digits, `_ - . / \\ @ + ~`.
const isPathByte = (c: number | undefined) =>
  isWord(c) || c === 45 || c === 46 || c === 47 || c === 92 || c === 64 || c === 43 || c === 126;

/**
 * Where a level word would start after a compiler-style location at `i`:
 * `file.ext:line:` or `file.ext:line:col:` and the blanks after it, as in
 * `coalesce.go:286: warning: …` or `src/a.c:3:5: error: …`. The file needs a
 * path separator or an extension (`.go`, `.tsx`), so `localhost:8080:` and
 * `step:3` are not locations. Returns -1 when there is none.
 */
export function locationEnd(b: Uint8Array, i: number, e: number): number {
  const lim = Math.min(e, i + 256);
  let j = i;
  let slash = false;
  let dot = -1;
  // A Windows drive: `C:\src\a.c:3:`.
  if (isLetter(b[i]) && b[i + 1] === 58 && (b[i + 2] === 92 || b[i + 2] === 47)) {
    j = i + 2;
    slash = true;
  }
  while (j < lim && isPathByte(b[j])) {
    const c = b[j]!;
    if (c === 47 || c === 92) {
      slash = true;
      dot = -1;
    } else if (c === 46) dot = j;
    j++;
  }
  if (j === i || b[j] !== 58 || !isDigit(b[j + 1])) return -1;
  if (!slash) {
    // An extension: 1–8 letters or digits after the last dot, at least one a letter.
    const n = j - dot - 1;
    if (dot <= i || n < 1 || n > 8) return -1;
    let letter = false;
    for (let k = dot + 1; k < j; k++) {
      if (!isWord(b[k]) || b[k] === 95) return -1;
      if (isLetter(b[k])) letter = true;
    }
    if (!letter) return -1;
  }
  // :line, then an optional :col, then the closing colon.
  for (let part = 0; part < 2; part++) {
    j++;
    const d = j;
    while (j < e && isDigit(b[j])) j++;
    if (j === d || j - d > 9 || b[j] !== 58) return -1;
    if (!isDigit(b[j + 1])) break;
  }
  return skipBlank(b, j + 1, e);
}

const P_SPACE_ERROR_COLON = lit(" error:");

// A leading `name |` container prefix (docker compose, stern). A pipe later in
// the message is not one.
function isPipePrefix(b: Uint8Array, i: number, e: number): boolean {
  const lim = Math.min(e, i + 64);
  let j = i;
  while (j < lim && isPathByte(b[j])) j++;
  return j > i && b[skipBlank(b, j, e)] === 124;
}

// The level of `warning:` / `Error:` / `fatal error:` at `p`, or 0.
function colonLevel(b: Uint8Array, p: number, e: number): number {
  let q = p;
  let upper = true;
  let restLower = true;
  while (q < e && isLetter(b[q])) {
    if (b[q]! >= 97) upper = false;
    else if (q > p) restLower = false;
    q++;
  }
  if (q - p < 3 || q - p > 8 || !(upper || restLower)) return 0;
  const w = levelWord(b, p, q);
  if (!w) return 0;
  if (b[q] === 58) return w;
  // gcc and clang: `fatal error: …`.
  return w === 6 && startsWith(b, q, e, P_SPACE_ERROR_COLON) ? 6 : 0;
}

const P_GH_ERROR = lit("::error");
const P_GH_WARNING = lit("::warning");
const P_AZ_ERROR = lit("##[error]");
const P_AZ_WARNING = lit("##[warning]");
const P_LEVEL_EQ = lit("level=");
const P_LVL_EQ = lit("lvl=");
const P_LEVEL_JSON = lit('"level"');

// The first level word starting in `[i, lim)`, as a level code, or 0.
function scanLevelWords(b: Uint8Array, i: number, lim: number, ve: number): number {
  let k = i;
  // Whether the byte before `k` ends a word (start, punctuation, an escape).
  let boundary = true;
  while (k < lim) {
    const c = b[k]!;
    if (c === ESC) {
      k = skipEscape(b, k, ve);
      boundary = true;
      continue;
    }
    if (!isLetter(c)) {
      boundary = !isWord(c);
      k++;
      continue;
    }
    const p = k;
    const atBoundary = boundary;
    while (k < ve && isLetter(b[k])) k++;
    boundary = false;
    const len = k - p;
    if (!atBoundary || len < 3 || len > 8 || isWord(b[k])) continue;
    let upper = true;
    let restLower = true;
    for (let j = p; j < k; j++) {
      const ch = b[j]!;
      if (ch >= 97) upper = false;
      else if (j > p) restLower = false;
    }
    const before = b[p - 1];
    const after = b[k];
    if (upper) {
      const w = levelWord(b, p, k);
      if (w) return w;
    } else if (restLower) {
      const bracketed = (before === 91 && after === 93) || (before === 60 && after === 62);
      const leadingColon = p === i && (after === 58 || after === 91);
      if (bracketed || leadingColon) {
        const w = levelWord(b, p, k);
        if (w) return w;
      }
    }
  }
  return 0;
}

/**
 * Sniffs a level code (0 none, 1 trace … 6 fatal) from the visible bytes of
 * a line. Recognises level words near the start (`ERROR`, `WARN`, `[info]`,
 * `error:`, and `warning:` after a compiler-style `file.go:12:` location),
 * logfmt `level=`, JSON `"level":`, and GitHub Actions / Azure `::error::` /
 * `##[warning]`.
 */
export function sniffLevel(b: Uint8Array, vs: number, ve: number): number {
  const i = contentStart(b, vs, ve);
  if (b[i] === 58) {
    if (startsWith(b, i, ve, P_GH_ERROR)) return 5;
    if (startsWith(b, i, ve, P_GH_WARNING)) return 4;
  } else if (b[i] === 35) {
    if (startsWith(b, i, ve, P_AZ_ERROR)) return 5;
    if (startsWith(b, i, ve, P_AZ_WARNING)) return 4;
  }
  // `file.go:12: warning: …`: a level word and a colon right after a
  // location, at the start or after other prefixes (`10:11:12`, `[tag]`).
  let loc = isPathByte(b[i]) ? locationEnd(b, i, ve) : -1;
  if (loc < 0 && (isDigit(b[i]) || b[i] === 91 || isPipePrefix(b, i, ve))) {
    const m = skipBlank(b, messageStart(b, i, ve), ve);
    if (m > i && isPathByte(b[m])) {
      loc = locationEnd(b, m, ve);
      // A level in the prefix (`WARN a.go:1: error: x`) is the line's level.
      const w = loc >= 0 ? scanLevelWords(b, i, m, ve) : 0;
      if (w) return w;
    }
  }
  if (loc >= 0) {
    const w = colonLevel(b, loc, ve);
    if (w) return w;
  }
  const word = scanLevelWords(b, i, Math.min(ve, i + 96), ve);
  if (word) return word;
  // logfmt.
  const lf = Math.min(ve, vs + 512);
  let at = indexOfBytes(b, vs, lf, P_LEVEL_EQ);
  let skip = P_LEVEL_EQ.length;
  if (at < 0) {
    at = indexOfBytes(b, vs, lf, P_LVL_EQ);
    skip = P_LVL_EQ.length;
  }
  if (at >= 0 && (at === vs || !isWord(b[at - 1]))) {
    let v = at + skip;
    if (b[v] === 34) v++;
    const w = levelValue(b, v, ve);
    if (w) return w;
  }
  // JSON lines.
  const js = indexOfBytes(b, vs, Math.min(ve, vs + 1024), P_LEVEL_JSON);
  if (js >= 0) {
    let v = js + P_LEVEL_JSON.length;
    while (b[v] === 32) v++;
    if (b[v] === 58) {
      v++;
      while (b[v] === 32) v++;
      if (b[v] === 34) v++;
      const w = levelValue(b, v, ve);
      if (w) return w;
    }
  }
  return 0;
}

/** Detector enable bits. */
export const DETECT_WARNING = 1;
export const DETECT_ERROR = 2;
export const DETECT_EXCEPTION = 4;
export const DETECT_TEST_FAILED = 8;
export const DETECT_BUILD_FAILED = 16;
export const DETECT_ALL = 31;

const P_NPM_ERR = lit("npm ERR!");
const P_PNPM = lit("ERR_PNPM_");
const P_MAKE = lit("make");
const P_STARS = lit("***");
const P_ERROR_CAP = lit("Error");
const P_BUILD_FAILED_UP = lit("BUILD FAILED");
const P_BUILD_FAILED = lit("Build failed");
const P_ERROR_BUILD_FAILED = lit("error: build failed");
const P_COMPILATION_FAILED = lit("Compilation failed");
const P_EXIT_CODE = lit("exit code ");
const P_EXITED_CODE = lit("exited with code ");
const P_FAIL = lit("FAIL");
const P_FAILED = lit("FAILED");
const P_GO_FAIL = lit("--- FAIL:");
const P_NOT_OK = lit("not ok ");
const P_SPACE_FAILED = lit(" failed");
const P_PASS = lit("pass");
const P_TOTAL = lit("total");
const P_TEST = lit("est"); // test, Test, tests
const P_EQ = lit("==");
const P_TRACEBACK = lit("Traceback (most recent call last):");
const P_EXC_THREAD = lit("Exception in thread");
const P_PANIC = lit("panic:");
const P_UNHANDLED = lit("Unhandled exception");
const P_UNCAUGHT = lit("Uncaught ");
const P_IN_PROMISE = lit("(in promise) ");
const P_ERROR_WORD = lit("Error");
const P_EXCEPTION_WORD = lit("Exception");
const P_AT = lit("at ");
const P_FILE = lit('File "');

// The non-zero exit code after `p`, if any (`exit code 0` returns false).
function nonZeroCodeAfter(b: Uint8Array, s: number, e: number, p: Uint8Array): boolean {
  let from = s;
  for (;;) {
    const at = indexOfBytes(b, from, e, p);
    if (at < 0) return false;
    let i = at + p.length;
    if (b[i] === 45) i++; // negative codes are failures too
    if (isDigit(b[i])) {
      let nonZero = false;
      while (i < e && isDigit(b[i])) if (b[i++] !== 48) nonZero = true;
      if (nonZero) return true;
    }
    from = at + 1;
  }
}

// `N failed` in a test summary line, with N > 0.
function failedSummary(b: Uint8Array, s: number, e: number): boolean {
  let from = s;
  let found = false;
  for (;;) {
    const at = indexOfBytes(b, from, e, P_SPACE_FAILED);
    if (at < 0) break;
    from = at + 1;
    if (isWord(b[at + P_SPACE_FAILED.length])) continue;
    let i = at - 1;
    let nonZero = false;
    while (i >= s && isDigit(b[i])) if (b[i--] !== 48) nonZero = true;
    if (i === at - 1 || !nonZero || isWord(b[i])) continue;
    found = true;
    break;
  }
  if (!found) return false;
  return (
    indexOfBytes(b, s, e, P_PASS) >= 0 ||
    indexOfBytes(b, s, e, P_TOTAL) >= 0 ||
    indexOfBytes(b, s, e, P_TEST) >= 0 ||
    indexOfBytes(b, s, e, P_EQ) >= 0
  );
}

// An identifier ending in `Error` / `Exception` at `i`; returns its end or -1.
function errorName(b: Uint8Array, i: number, e: number): number {
  let q = i;
  while (q < e && isIdent(b[q])) q++;
  if (q === i) return -1;
  const endsWith = (p: Uint8Array) => q - i >= p.length && startsWith(b, q - p.length, q, p);
  return endsWith(P_ERROR_WORD) || endsWith(P_EXCEPTION_WORD) ? q : -1;
}

/**
 * Built-in marker code for one line, by priority: build failed, test
 * failed, exception, error, warning. `level` is the sniffed level code,
 * `hints` from `measure`, `mask` the enabled `DETECT_*` bits.
 */
export function detectMarker(
  b: Uint8Array,
  vs: number,
  ve: number,
  level: number,
  hints: number,
  mask: number,
): number {
  const i = skipBlank(b, messageStart(b, vs, ve), ve);
  const c = b[i];
  if (mask & DETECT_BUILD_FAILED) {
    if (c === 110 && startsWith(b, i, ve, P_NPM_ERR)) return MARKER_BUILD_FAILED;
    if (c === 69 && startsWith(b, i, ve, P_PNPM)) return MARKER_BUILD_FAILED;
    if (
      c === 109 &&
      startsWith(b, i, ve, P_MAKE) &&
      (b[i + 4] === 58 || b[i + 4] === 91) &&
      indexOfBytes(b, i, ve, P_STARS) >= 0 &&
      indexOfBytes(b, i, ve, P_ERROR_CAP) >= 0
    )
      return MARKER_BUILD_FAILED;
    if (
      hints & HINT_FAIL &&
      (indexOfBytes(b, vs, ve, P_BUILD_FAILED_UP) >= 0 ||
        indexOfBytes(b, vs, ve, P_BUILD_FAILED) >= 0 ||
        indexOfBytes(b, vs, ve, P_ERROR_BUILD_FAILED) >= 0 ||
        indexOfBytes(b, vs, ve, P_COMPILATION_FAILED) >= 0)
    )
      return MARKER_BUILD_FAILED;
    if (
      hints & HINT_EXIT &&
      (nonZeroCodeAfter(b, vs, ve, P_EXIT_CODE) || nonZeroCodeAfter(b, vs, ve, P_EXITED_CODE))
    )
      return MARKER_BUILD_FAILED;
  }
  if (mask & DETECT_TEST_FAILED) {
    if (c === 70) {
      if (startsWith(b, i, ve, P_FAILED) && !isWord(b[i + 6])) return MARKER_TEST_FAILED;
      if (startsWith(b, i, ve, P_FAIL) && !isWord(b[i + 4])) return MARKER_TEST_FAILED;
    }
    if (c === 45 && startsWith(b, i, ve, P_GO_FAIL)) return MARKER_TEST_FAILED;
    if (c === 110 && startsWith(b, i, ve, P_NOT_OK) && isDigit(b[i + 7])) return MARKER_TEST_FAILED;
    // ✗ U+2717, ✕ U+2715, × U+00D7, then a space.
    if (
      (c === 0xe2 && b[i + 1] === 0x9c && (b[i + 2] === 0x97 || b[i + 2] === 0x95) && b[i + 3] === 32) ||
      (c === 0xc3 && b[i + 1] === 0x97 && b[i + 2] === 32)
    )
      return MARKER_TEST_FAILED;
    if (hints & HINT_FAIL && failedSummary(b, vs, ve)) return MARKER_TEST_FAILED;
  }
  if (mask & DETECT_EXCEPTION) {
    if (c === 84 && startsWith(b, i, ve, P_TRACEBACK)) return MARKER_EXCEPTION;
    if (c === 69 && startsWith(b, i, ve, P_EXC_THREAD)) return MARKER_EXCEPTION;
    if (c === 112 && startsWith(b, i, ve, P_PANIC)) return MARKER_EXCEPTION;
    if (hints & HINT_EXC && indexOfBytes(b, vs, ve, P_UNHANDLED) >= 0) return MARKER_EXCEPTION;
    if (hints & HINT_ERR || hints & HINT_EXC) {
      const at = indexOfBytes(b, vs, ve, P_UNCAUGHT);
      if (at >= 0) {
        let n = at + P_UNCAUGHT.length;
        if (startsWith(b, n, ve, P_IN_PROMISE)) n += P_IN_PROMISE.length;
        if (errorName(b, n, ve) >= 0) return MARKER_EXCEPTION;
      }
    }
  }
  if (level >= 5 && mask & DETECT_ERROR) return MARKER_ERROR;
  if (level === 4 && mask & DETECT_WARNING) return MARKER_WARNING;
  return 0;
}

/** Whether the last `messageStart` call skipped any prefix. */
let prefixed = false;

const isBlank = (c: number | undefined) => c === 32 || c === 9;

// One line prefix token at `t`: a timestamp, an uppercase level word, a
// `[tag]` or a `name |` container prefix. Returns its end, or -1.
function prefixToken(b: Uint8Array, t: number, e: number): number {
  const c = b[t];
  if (c === undefined || t >= e) return -1;
  let j = t;
  if (isDigit(c)) {
    if (t + 10 < e && b[t + 4] === 45 && b[t + 7] === 45 && isDigit(b[t + 3])) {
      // ISO-8601 date, with `T` time or a separate `HH:mm:ss` part.
      j = t + 10;
      if (b[j] === 84) while (j < e && !isBlank(b[j])) j++;
      else if (b[j] === 32 && isDigit(b[j + 1]) && b[j + 3] === 58) {
        j++;
        while (j < e && !isBlank(b[j])) j++;
      }
    } else if (isDigit(b[t + 1]) && b[t + 2] === 58 && isDigit(b[t + 3]) && b[t + 5] === 58) {
      // HH:mm:ss(.SSS)
      while (j < e && !isBlank(b[j])) j++;
    } else {
      // Epoch seconds or milliseconds, optionally with a fraction.
      while (j < e && isDigit(b[j])) j++;
      if (j - t < 10 || j - t > 13) return -1;
      if (b[j] === 46) {
        j++;
        while (j < e && isDigit(b[j])) j++;
      }
    }
    return isBlank(b[j]) ? j : -1;
  }
  if (c === 91) {
    const lim = Math.min(e, t + 96);
    while (j < lim && b[j] !== 93) j++;
    if (j >= lim) return -1;
    j++;
    return isBlank(b[j]) || b[j] === 91 ? j : -1;
  }
  if (!isWord(c)) return -1;
  // Container prefix: `name |` (docker compose, stern, kubectl --prefix).
  while (j < e && (isWord(b[j]) || b[j] === 45 || b[j] === 46 || b[j] === 47)) j++;
  let k = j;
  while (k < e && isBlank(b[k])) k++;
  if (b[k] === 124 && isBlank(b[k + 1])) return k + 1;
  // An uppercase level word followed by a space (not `Error:`).
  let q = t;
  while (q < e && b[q]! >= 65 && b[q]! <= 90) q++;
  if (q - t >= 3 && isBlank(b[q]) && levelWord(b, t, q)) return q;
  return -1;
}

/**
 * Where the message starts after common prefixes: timestamps (ISO-8601,
 * `HH:mm:ss`, epoch), uppercase level words, `[tags]` and `name |`
 * container prefixes. Returns the position right after the last prefix
 * (before the blanks that follow it), or `s` when there is none, so callers
 * can still measure indentation. Sets `prefixed`.
 */
export function messageStart(b: Uint8Array, s: number, e: number): number {
  let i = s;
  prefixed = false;
  for (let n = 0; n < 8; n++) {
    const q = prefixToken(b, skipBlank(b, i, e), e);
    if (q < 0) break;
    i = q;
    prefixed = true;
  }
  return i;
}

/**
 * Whether the line is a `SomethingError: …` / `SomethingException: …`
 * header. It becomes an exception marker only if a stack frame follows.
 */
export function isExceptionHeader(b: Uint8Array, vs: number, ve: number, hints: number): boolean {
  if (!(hints & (HINT_ERR | HINT_EXC))) return false;
  const i = skipBlank(b, messageStart(b, vs, ve), ve);
  const q = errorName(b, i, ve);
  return q >= 0 && b[q] === 58 && (q + 1 === ve || b[q + 1] === 32);
}

const P_LINE_REF = lit('", line ');

/**
 * Whether the line is a stack frame: indented `at …(…)` / `at path:line`,
 * or Python's `File "…", line N`, after any line prefix. Behind a prefix the
 * frame needs two spaces or a tab, so `12:00:01 at noon` is not one.
 */
export function isStackFrame(b: Uint8Array, vs: number, ve: number): boolean {
  let i = messageStart(b, vs, ve);
  const pre = prefixed;
  let spaces = 0;
  let tab = false;
  while (i < ve && isBlank(b[i])) {
    if (b[i] === 9) tab = true;
    spaces++;
    i++;
  }
  if (startsWith(b, i, ve, P_FILE)) return indexOfBytes(b, i, ve, P_LINE_REF) >= 0;
  const indented = pre ? tab || spaces >= 2 : spaces >= 1;
  if (!indented || !startsWith(b, i, ve, P_AT) || i + 3 >= ve || b[i + 3] === 32) return false;
  for (let k = i + 3; k < ve; k++) {
    if (b[k] === 40) return true;
    if (b[k] === 58 && isDigit(b[k + 1])) return true;
  }
  return false;
}
