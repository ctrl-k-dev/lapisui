/**
 * ANSI SGR tokenizer for one log line (LogViewer).
 *
 * State resets at each line, so any row can be rendered on its own. Colours
 * are small integers:
 *
 * - `0`: default (no colour)
 * - `1`–`8`: black, red, green, yellow, blue, magenta, cyan, white
 * - `9`–`16`: the bright forms of the same eight
 * - `256 + n`: xterm 256-colour index `n` (only in `raw` mode)
 * - `0x1000000 | 0xRRGGBB`: truecolor (only in `raw` mode)
 */

/** How escape codes are treated. */
export type AnsiMode = "theme" | "raw" | "strip";

/** Style flags in `AnsiRun.flags`. */
export const ANSI_BOLD = 1;
export const ANSI_DIM = 2;
export const ANSI_ITALIC = 4;
export const ANSI_UNDERLINE = 8;
export const ANSI_INVERSE = 16;

/** A stretch of text with one style. */
export interface AnsiRun {
  text: string;
  /** Foreground colour code (see the file comment). `0` is the default. */
  fg: number;
  /** Background colour code. */
  bg: number;
  /** Bitmask of `ANSI_*` flags. */
  flags: number;
}

const TRUECOLOR = 1 << 24;

const NAMES = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];

/** The xterm default palette for codes 1–16 (index 0 is code 1). */
const BASIC_RGB = [
  0x000000, 0xcd0000, 0x00cd00, 0xcdcd00, 0x0000ee, 0xcd00cd, 0x00cdcd, 0xe5e5e5, 0x7f7f7f, 0xff0000, 0x00ff00,
  0xffff00, 0x5c5cff, 0xff00ff, 0x00ffff, 0xffffff,
];

/** Nearest of the 16 basic colours to an RGB value, as a code 1–16. */
function nearestBasic(r: number, g: number, b: number): number {
  let best = 1;
  let bestD = Infinity;
  for (let i = 0; i < 16; i++) {
    const c = BASIC_RGB[i];
    const dr = r - (c >> 16);
    const dg = g - ((c >> 8) & 255);
    const db = b - (c & 255);
    const d = dr * dr + dg * dg + db * db;
    if (d < bestD) {
      bestD = d;
      best = i + 1;
    }
  }
  return best;
}

/** RGB of xterm 256-colour index `n`, packed as 0xRRGGBB. */
function xterm256Rgb(n: number): number {
  if (n < 16) return BASIC_RGB[n];
  if (n >= 232) {
    const v = 8 + (n - 232) * 10;
    return (v << 16) | (v << 8) | v;
  }
  const i = n - 16;
  const level = (x: number) => (x === 0 ? 0 : 55 + x * 40);
  return (level(Math.floor(i / 36)) << 16) | (level(Math.floor(i / 6) % 6) << 8) | level(i % 6);
}

let snap256: Uint8Array | undefined;

function snapIndex(n: number): number {
  if (n < 16) return n + 1;
  if (!snap256) {
    snap256 = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const c = xterm256Rgb(i);
      snap256[i] = nearestBasic(c >> 16, (c >> 8) & 255, c & 255);
    }
  }
  return snap256[n & 255];
}

/** Snaps any colour code to one of the 16 basic codes (0 stays 0). */
export function snapAnsiColor(code: number): number {
  if (code <= 16) return code;
  if (code & TRUECOLOR) return nearestBasic((code >> 16) & 255, (code >> 8) & 255, code & 255);
  return snapIndex(code - 256);
}

/** Token name for a basic code: `1` is `"black"`, `10` is `"bright-red"`. */
export function ansiColorName(code: number): string {
  return code > 8 ? `bright-${NAMES[code - 9]}` : NAMES[code - 1];
}

/**
 * CSS colour for a code. In `theme` mode only basic codes appear, and they map
 * to the `--log-ansi-*` tokens. In `raw` mode the exact colour is returned.
 * Returns `undefined` for the default colour.
 */
export function ansiCssColor(code: number, mode: AnsiMode = "theme"): string | undefined {
  if (code === 0) return undefined;
  if (mode === "theme") {
    const c = snapAnsiColor(code);
    return `var(--log-ansi-${ansiColorName(c)})`;
  }
  let rgb: number;
  if (code & TRUECOLOR) rgb = code & 0xffffff;
  else if (code > 16) rgb = xterm256Rgb(code - 256);
  else rgb = BASIC_RGB[code - 1];
  return `rgb(${rgb >> 16} ${(rgb >> 8) & 255} ${rgb & 255})`;
}

const params: number[] = [];

/**
 * Splits a line into styled runs.
 *
 * Escape sequences are never part of the output text. `theme` snaps
 * 256-colour and truecolor to the 16 basic codes, `raw` keeps exact values,
 * `strip` drops all styling (one unstyled run).
 */
export function tokenizeAnsi(line: string, mode: AnsiMode = "theme"): AnsiRun[] {
  let i = line.indexOf("\x1b");
  if (i < 0) return [{ text: line, fg: 0, bg: 0, flags: 0 }];
  const strip = mode === "strip";
  const snap = mode === "theme";
  const out: AnsiRun[] = [];
  const len = line.length;
  let fg = 0;
  let bg = 0;
  let fl = 0;
  let start = 0;

  const flush = (end: number) => {
    if (end > start) {
      const s = line.slice(start, end);
      const last = out[out.length - 1];
      if (last && last.fg === fg && last.bg === bg && last.flags === fl) last.text += s;
      else out.push({ text: s, fg, bg, flags: fl });
    }
  };

  while (i >= 0) {
    flush(i);
    const c1 = line.charCodeAt(i + 1);
    let next: number;
    if (c1 === 91) {
      // CSI: ESC [ params final
      let j = i + 2;
      params.length = 0;
      let n = 0;
      let priv = false;
      for (; j < len; j++) {
        const c = line.charCodeAt(j);
        if (c >= 48 && c <= 57) {
          n = n * 10 + c - 48;
        } else if (c === 59 || c === 58) {
          params.push(n);
          n = 0;
        } else if (c >= 60 && c <= 63) priv = true;
        else break;
      }
      params.push(n);
      // Skip intermediate bytes (0x20–0x2F).
      while (j < len && line.charCodeAt(j) >= 32 && line.charCodeAt(j) <= 47) j++;
      const fin = line.charCodeAt(j);
      if (fin === 109 && !priv && j < len && !strip) {
        for (let k = 0; k < params.length; k++) {
          const p = params[k];
          if (p === 0) {
            fg = 0;
            bg = 0;
            fl = 0;
          } else if (p === 1) fl |= ANSI_BOLD;
          else if (p === 2) fl |= ANSI_DIM;
          else if (p === 3) fl |= ANSI_ITALIC;
          else if (p === 4) fl |= ANSI_UNDERLINE;
          else if (p === 7) fl |= ANSI_INVERSE;
          else if (p === 22) fl &= ~(ANSI_BOLD | ANSI_DIM);
          else if (p === 23) fl &= ~ANSI_ITALIC;
          else if (p === 24) fl &= ~ANSI_UNDERLINE;
          else if (p === 27) fl &= ~ANSI_INVERSE;
          else if (p === 39) fg = 0;
          else if (p === 49) bg = 0;
          else if (p >= 30 && p <= 37) fg = p - 29;
          else if (p >= 90 && p <= 97) fg = p - 81;
          else if (p >= 40 && p <= 47) bg = p - 39;
          else if (p >= 100 && p <= 107) bg = p - 91;
          else if (p === 38 || p === 48) {
            let v = -1;
            if (params[k + 1] === 5 && k + 2 < params.length) {
              const idx = params[k + 2];
              k += 2;
              if (idx <= 255) v = snap ? snapIndex(idx) : idx < 16 ? idx + 1 : 256 + idx;
            } else if (params[k + 1] === 2 && k + 4 < params.length) {
              const r = params[k + 2] & 255;
              const g = params[k + 3] & 255;
              const b = params[k + 4] & 255;
              k += 4;
              v = snap ? nearestBasic(r, g, b) : TRUECOLOR | (r << 16) | (g << 8) | b;
            } else k = params.length;
            if (v >= 0) {
              if (p === 38) fg = v;
              else bg = v;
            }
          }
        }
      }
      next = j + 1;
    } else if (c1 === 93 || c1 === 80 || c1 === 95 || c1 === 94 || c1 === 88) {
      // OSC / DCS / APC / PM / SOS: skip to BEL or ESC \ . Link text stays.
      let j = i + 2;
      for (; j < len; j++) {
        const c = line.charCodeAt(j);
        if (c === 7) break;
        if (c === 27 && line.charCodeAt(j + 1) === 92) {
          j++;
          break;
        }
      }
      next = j + 1;
    } else {
      // Two-byte escape, or with intermediates (ESC ( B).
      let j = i + 1;
      while (j < len && line.charCodeAt(j) >= 32 && line.charCodeAt(j) <= 47) j++;
      next = j + 1;
    }
    start = next > len ? len : next;
    i = line.indexOf("\x1b", start);
  }
  if (strip) {
    fg = 0;
    bg = 0;
    fl = 0;
  }
  flush(len);
  return out.length > 0 ? out : [{ text: "", fg: 0, bg: 0, flags: 0 }];
}

/** The line without any escape sequences. */
export function stripAnsi(line: string): string {
  if (line.indexOf("\x1b") < 0) return line;
  const runs = tokenizeAnsi(line, "strip");
  return runs[0].text;
}
