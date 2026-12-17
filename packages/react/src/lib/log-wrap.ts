/**
 * Wrapped-line height maths for the LogViewer (design doc 3.3).
 *
 * A line's height is computed from its text, never measured from the DOM.
 * `char` wrap uses column arithmetic; `word` wrap uses Pretext.
 */

/* ------------------------------------------------------------------ */
/* Display columns                                                     */
/* ------------------------------------------------------------------ */

/** Inclusive code point ranges that take two columns. */
const WIDE: readonly number[] = [
  0x1100, 0x115f, 0x231a, 0x231b, 0x2329, 0x232a, 0x23e9, 0x23ec, 0x23f0, 0x23f0, 0x23f3, 0x23f3, 0x25fd, 0x25fe,
  0x2614, 0x2615, 0x2648, 0x2653, 0x267f, 0x267f, 0x2693, 0x2693, 0x26a1, 0x26a1, 0x26aa, 0x26ab, 0x26bd, 0x26be,
  0x26c4, 0x26c5, 0x26ce, 0x26ce, 0x26d4, 0x26d4, 0x26ea, 0x26ea, 0x26f2, 0x26f3, 0x26f5, 0x26f5, 0x26fa, 0x26fa,
  0x26fd, 0x26fd, 0x2705, 0x2705, 0x270a, 0x270b, 0x2728, 0x2728, 0x274c, 0x274c, 0x274e, 0x274e, 0x2753, 0x2755,
  0x2757, 0x2757, 0x2795, 0x2797, 0x27b0, 0x27b0, 0x27bf, 0x27bf, 0x2b1b, 0x2b1c, 0x2b50, 0x2b50, 0x2b55, 0x2b55,
  0x2e80, 0x303e, 0x3041, 0x33ff, 0x3400, 0x4dbf, 0x4e00, 0x9fff, 0xa000, 0xa4cf, 0xa960, 0xa97f, 0xac00, 0xd7a3,
  0xf900, 0xfaff, 0xfe10, 0xfe19, 0xfe30, 0xfe6f, 0xff00, 0xff60, 0xffe0, 0xffe6, 0x16fe0, 0x16fe4, 0x17000, 0x18cff,
  0x1b000, 0x1b2ff, 0x1f004, 0x1f004, 0x1f0cf, 0x1f0cf, 0x1f18e, 0x1f18e, 0x1f191, 0x1f19a, 0x1f200, 0x1f251,
  0x1f300, 0x1f320, 0x1f32d, 0x1f335, 0x1f337, 0x1f37c, 0x1f37e, 0x1f393, 0x1f3a0, 0x1f3ca, 0x1f3cf, 0x1f3d3,
  0x1f3e0, 0x1f3f0, 0x1f3f4, 0x1f3f4, 0x1f3f8, 0x1f43e, 0x1f440, 0x1f440, 0x1f442, 0x1f4fc, 0x1f4ff, 0x1f53d,
  0x1f54b, 0x1f54e, 0x1f550, 0x1f567, 0x1f57a, 0x1f57a, 0x1f595, 0x1f596, 0x1f5a4, 0x1f5a4, 0x1f5fb, 0x1f64f,
  0x1f680, 0x1f6c5, 0x1f6cc, 0x1f6cc, 0x1f6d0, 0x1f6d2, 0x1f6d5, 0x1f6d7, 0x1f6dc, 0x1f6df, 0x1f6eb, 0x1f6ec,
  0x1f6f4, 0x1f6fc, 0x1f7e0, 0x1f7eb, 0x1f90c, 0x1f93a, 0x1f93c, 0x1f945, 0x1f947, 0x1f9ff, 0x1fa70, 0x1faff,
  0x20000, 0x3fffd,
];

/** Inclusive ranges that take no columns (combining marks, joiners, selectors). */
const ZERO: readonly number[] = [
  0x0300, 0x036f, 0x0483, 0x0489, 0x0591, 0x05bd, 0x05bf, 0x05bf, 0x05c1, 0x05c2, 0x05c4, 0x05c5, 0x05c7, 0x05c7,
  0x0610, 0x061a, 0x064b, 0x065f, 0x0670, 0x0670, 0x06d6, 0x06dc, 0x06df, 0x06e4, 0x0900, 0x0902, 0x093c, 0x093c,
  0x0941, 0x0948, 0x094d, 0x094d, 0x0e31, 0x0e31, 0x0e34, 0x0e3a, 0x0e47, 0x0e4e, 0x1ab0, 0x1aff, 0x1dc0, 0x1dff,
  0x200b, 0x200d, 0x2060, 0x2064, 0x20d0, 0x20ff, 0x3099, 0x309a, 0xfe00, 0xfe0f, 0xfe20, 0xfe2f, 0xfeff, 0xfeff,
  0x1f3fb, 0x1f3ff, 0xe0020, 0xe007f, 0xe0100, 0xe01ef,
];

function inRanges(cp: number, table: readonly number[]): boolean {
  let lo = 0;
  let hi = table.length / 2 - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cp < table[mid * 2]) hi = mid - 1;
    else if (cp > table[mid * 2 + 1]) lo = mid + 1;
    else return true;
  }
  return false;
}

/** Text we cannot size by columns: right-to-left scripts and bidi controls. */
function isUnsizable(cp: number): boolean {
  return (
    (cp >= 0x0590 && cp <= 0x08ff) ||
    (cp >= 0xfb1d && cp <= 0xfdff) ||
    (cp >= 0xfe70 && cp <= 0xfeff && cp !== 0xfeff) ||
    cp === 0x200e ||
    cp === 0x200f ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2066 && cp <= 0x2069)
  );
}

/** Result of {@link measureColumns}. */
export interface ColumnInfo {
  columns: number;
  /** True when the text has something the table cannot size (bidi, RTL scripts). Fall back to word-mode measuring. */
  unsure: boolean;
}

/**
 * Terminal-style display columns of a decoded string, plus a flag for text it
 * cannot size. Tabs advance to the next multiple of 8, East Asian Wide and
 * Fullwidth characters and emoji take 2, combining marks and joiners take 0.
 */
export function measureColumns(str: string): ColumnInfo {
  let col = 0;
  let unsure = false;
  let afterZwj = false;
  const n = str.length;
  for (let i = 0; i < n; i++) {
    let cp = str.charCodeAt(i);
    if (cp < 0x300) {
      if (cp === 9) col += 8 - (col & 7);
      else if (cp >= 32 && cp !== 127) col++;
      afterZwj = false;
      continue;
    }
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < n) {
      const lo = str.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo <= 0xdfff) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
        i++;
      }
    }
    if (isUnsizable(cp)) unsure = true;
    if (inRanges(cp, ZERO)) {
      afterZwj = cp === 0x200d;
      continue;
    }
    if (afterZwj) {
      afterZwj = false;
      continue;
    }
    col += inRanges(cp, WIDE) ? 2 : 1;
  }
  return { columns: col, unsure };
}

/** Display columns of a decoded string. See {@link measureColumns}. */
export function displayColumns(str: string): number {
  return measureColumns(str).columns;
}

/** How many characters fit in one visual row: `floor(contentWidth / advance)`, at least 1. */
export function columnsPerRow(contentWidthPx: number, advancePx: number): number {
  if (!(advancePx > 0) || !(contentWidthPx > 0)) return 1;
  return Math.max(1, Math.floor(contentWidthPx / advancePx));
}

/** Visual rows of a line in `char` wrap: `max(1, ceil(columns / columnsPerRow))`. */
export function charRows(columns: number, columnsPerRowValue: number): number {
  return Math.max(1, Math.ceil(columns / Math.max(1, columnsPerRowValue)));
}

/* ------------------------------------------------------------------ */
/* Word wrap (Pretext)                                                 */
/* ------------------------------------------------------------------ */

/** The part of `@chenglou/pretext` we use. Typed locally so it is never imported statically. */
export interface PretextModule {
  prepare(text: string, font: string, options?: { whiteSpace?: "normal" | "pre-wrap" }): unknown;
  layout(prepared: unknown, maxWidth: number, lineHeight: number): { height: number; lineCount: number };
  clearCache(): void;
  setLocale(locale?: string): void;
}

/** Loads Pretext on first use (a dynamic import, so unused it costs nothing). */
export async function loadPretext(locale?: string): Promise<PretextModule> {
  const mod = (await import("@chenglou/pretext")) as unknown as PretextModule;
  if (locale) mod.setLocale(locale);
  return mod;
}

/** Options for {@link createWordWrapper}. */
export interface WordWrapperOptions {
  /** CSS font shorthand, e.g. `'12px "JetBrains Mono"'`. */
  font: string;
  /** Row height in px. */
  lineHeight: number;
  /** Prepared texts kept. Default 20,000. */
  cacheSize?: number;
}

/** Row counts for word-wrapped lines. */
export interface WordWrapper {
  /**
   * Visual rows of `text` at `widthPx`. `key` identifies the line (its index)
   * so the prepared text can be reused when only the width changes. Text is
   * re-prepared if it differs from the cached one.
   */
  rows(key: number, text: string, widthPx: number): number;
  /** Forgets all prepared texts and Pretext's measurement cache (fonts or zoom changed). */
  clear(): void;
  /** Number of prepared texts held. */
  readonly size: number;
}

/**
 * Creates a word-wrap row counter over a loaded Pretext module, with an LRU of
 * prepared texts. Pass the module from {@link loadPretext} (or a fake in tests).
 */
export function createWordWrapper(options: WordWrapperOptions, pretext: PretextModule): WordWrapper {
  const { font, lineHeight, cacheSize = 20_000 } = options;
  const cache = new Map<number, { text: string; prepared: unknown }>();
  return {
    rows(key, text, widthPx) {
      let entry = cache.get(key);
      if (entry && entry.text === text) {
        cache.delete(key);
      } else {
        entry = { text, prepared: pretext.prepare(text, font, { whiteSpace: "pre-wrap" }) };
        cache.delete(key);
        if (cache.size >= cacheSize) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
      }
      cache.set(key, entry);
      return Math.max(1, pretext.layout(entry.prepared, widthPx, lineHeight).lineCount);
    },
    clear() {
      cache.clear();
      pretext.clearCache();
    },
    get size() {
      return cache.size;
    },
  };
}
