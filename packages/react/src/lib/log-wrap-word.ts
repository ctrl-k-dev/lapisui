// Word-wrap row counting over Pretext. The LogViewer imports this module
// dynamically when wrap is "word", so neither it nor Pretext is in the main
// LogViewer import.

/* ------------------------------------------------------------------ */
/* Word wrap (Pretext)                                                 */
/* ------------------------------------------------------------------ */

/** The part of `@chenglou/pretext` we use. Typed locally so it is never imported statically. */
export interface PretextModule {
  prepare(text: string, font: string, options?: { whiteSpace?: "normal" | "pre-wrap"; letterSpacing?: number }): unknown;
  layout(prepared: unknown, maxWidth: number, lineHeight: number): { height: number; lineCount: number };
  clearCache(): void;
  setLocale(locale?: string): void;
}

/** Loads Pretext (a dynamic import, so unused it costs nothing). */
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
  /** CSS letter spacing in px. Default 0. */
  letterSpacing?: number;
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
  const { font, lineHeight, letterSpacing = 0, cacheSize = 20_000 } = options;
  const cache = new Map<number, { text: string; prepared: unknown }>();
  return {
    rows(key, text, widthPx) {
      let entry = cache.get(key);
      if (entry && entry.text === text) {
        cache.delete(key);
      } else {
        entry = { text, prepared: pretext.prepare(text, font, { whiteSpace: "pre-wrap", letterSpacing }) };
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

/** Loads Pretext and returns a word wrapper over it. */
export async function loadWordWrapper(options: WordWrapperOptions, locale?: string): Promise<WordWrapper> {
  return createWordWrapper(options, await loadPretext(locale));
}
