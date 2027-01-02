/**
 * Line index for Code. Lines end at `\n` or `\r\n`, and a final terminator
 * doesn't start another line. The source is never split: starts are in a typed
 * array and lines are sliced when rendered.
 */
export interface CodeLines {
  readonly code: string;
  readonly count: number;
  /** Start of each line, then the length of `code` at `[count]`. */
  readonly starts: Uint32Array;
  /** Width of the widest line in `ch`, near enough to size the content. */
  readonly columns: number;
}

const LF = 10;
const CR = 13;
const TAB = 9;
/** The CSS default. */
const TAB_SIZE = 8;

export function indexLines(code: string): CodeLines {
  let starts = new Uint32Array(Math.max(16, code.length >>> 5));
  let count = 1;
  let columns = 0;
  let width = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    if (c === LF) {
      if (width > columns) columns = width;
      width = 0;
      if (i + 1 === code.length) break;
      if (count + 1 >= starts.length) {
        const grown = new Uint32Array(starts.length * 2);
        grown.set(starts);
        starts = grown;
      }
      starts[count++] = i + 1;
    } else if (c === TAB) width += TAB_SIZE - (width % TAB_SIZE);
    // CJK and fullwidth forms take two cells. A surrogate pair counts as two already.
    else width += (c >= 0x2e80 && c < 0xd800) || c >= 0xf900 ? 2 : 1;
  }
  starts[count] = code.length;
  return { code, count, starts: starts.subarray(0, count + 1), columns: Math.max(columns, width) };
}

/** End of a line, without its terminator. */
export function lineEnd({ code, starts }: CodeLines, line: number): number {
  const start = starts[line]!;
  let end = starts[line + 1]!;
  if (end > start && code.charCodeAt(end - 1) === LF) {
    end--;
    if (end > start && code.charCodeAt(end - 1) === CR) end--;
  }
  return end;
}

/**
 * Visual rows before each line, and the total at `[count]`, when lines wrap at
 * `columns`. An estimate (words, tabs and wide characters wrap differently)
 * until `setRows` corrects it with measured lines.
 */
export function estimateRows(lines: CodeLines, columns: number): Uint32Array {
  const rows = new Uint32Array(lines.count + 1);
  for (let i = 0; i < lines.count; i++) {
    const length = lines.starts[i + 1]! - lines.starts[i]!;
    rows[i + 1] = rows[i]! + Math.max(1, Math.ceil(length / columns));
  }
  return rows;
}

/** Sets the measured rows of some lines. Returns whether anything changed. */
export function setRows(rows: Uint32Array, measured: ReadonlyMap<number, number>): boolean {
  let first = Infinity;
  for (const [line, n] of measured) {
    if (rows[line + 1]! - rows[line]! !== n) first = Math.min(first, line);
  }
  if (first === Infinity) return false;
  // The old start of the line, which the loop has already overwritten.
  let before = rows[first]!;
  for (let i = first; i < rows.length - 1; i++) {
    const end = rows[i + 1]!;
    rows[i + 1] = rows[i]! + (measured.get(i) ?? end - before);
    before = end;
  }
  return true;
}

/** The line at a visual row. Without wrapping (`null`) every line is one row. */
export function lineAtRow(rows: Uint32Array | null, count: number, row: number): number {
  const at = Math.floor(row);
  if (!rows) return Math.min(Math.max(at, 0), count - 1);
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (rows[mid]! <= at) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
