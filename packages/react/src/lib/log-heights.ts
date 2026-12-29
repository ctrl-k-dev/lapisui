/**
 * Row heights for the LogViewer (design doc 3.3). A line's height is computed
 * from its text, never measured from the DOM: `visualRows × rowHeight`.
 *
 * - `off`: one row, unless the line was expanded (then it wraps by character).
 * - `char`: `ceil(displayColumns / columnsPerRow)`. Columns come from the
 *   engine's index; a line whose shown text differs (non-ASCII, structured
 *   rows) gets exact columns once it is decoded (`setColumns`).
 * - `word`: exact rows from Pretext where known (`setWordRows`), else the
 *   `char` estimate.
 *
 * Under CSS word spacing (WCAG 1.4.12) both modes use rows read from the DOM
 * for the lines on screen, also through `setWordRows`.
 */
import { charRows } from "@ctrl-k/lapis-react/lib/log-wrap";

/** Wrap mode. */
export type LogWrap = "off" | "char" | "word";

/** What the height model reads per line. */
export interface HeightSource {
  getColumns(line: number): number;
  viewLine(pos: number): number;
}

/** Row heights for every line in the view, computed, not measured. */
export class LogHeights {
  wrap: LogWrap = "off";
  rowHeight = 20;
  /** Characters per visual row for the wrapping text. */
  columnsPerRow = 80;
  /** Exact display columns of decoded lines whose index count is not exact. */
  readonly columns = new Map<number, number>();
  /** Exact rows by line, for the current width: word wrap, or any wrap under CSS word spacing. */
  readonly wordRows = new Map<number, number>();
  /** Lines expanded past `maxRenderedLineLength` in `off` mode. */
  readonly expanded = new Set<number>();
  /** Lines that render as one row whatever their length (grid rows not yet parsed). */
  fixedRows: ((line: number) => boolean) | null = null;

  constructor(private readonly source: HeightSource) {}

  /** Display columns used for a line. */
  columnsOf(line: number): number {
    return this.columns.get(line) ?? this.source.getColumns(line);
  }

  /** Visual rows of a line. */
  rows(line: number): number {
    if (this.wrap === "off") {
      if (!this.expanded.has(line)) return 1;
    } else if (this.fixedRows?.(line)) return 1;
    return this.wordRows.get(line) ?? charRows(this.columnsOf(line), this.columnsPerRow);
  }

  /** Height in px of the row at a view position. */
  size(pos: number): number {
    return this.rows(this.source.viewLine(pos)) * this.rowHeight;
  }

  /**
   * Records exact columns for a decoded line. Returns true if its height
   * changed (the virtualizer must re-measure). `keep` stores the value even
   * when it equals the index count (for `fixedRows` checks).
   */
  setColumns(line: number, columns: number, keep = false): boolean {
    const before = this.rows(line);
    if (!keep && columns === this.source.getColumns(line)) this.columns.delete(line);
    else {
      if (this.columns.size > 50_000) this.columns.clear();
      this.columns.set(line, columns);
    }
    return this.rows(line) !== before;
  }

  /** Records exact rows (word wrap or word spacing). Returns true if the height changed. */
  setWordRows(line: number, rows: number): boolean {
    const before = this.rows(line);
    this.wordRows.set(line, rows);
    return this.rows(line) !== before;
  }

  /** Forgets exact word rows (width, font or zoom changed). */
  clearWordRows(): void {
    this.wordRows.clear();
  }

  /** Drops per-line data for lines before `firstLine` (evicted). */
  evict(firstLine: number): void {
    for (const map of [this.columns, this.wordRows]) for (const k of map.keys()) if (k < firstLine) map.delete(k);
    for (const k of this.expanded) if (k < firstLine) this.expanded.delete(k);
  }

  /** Forgets everything per line (the log was cleared). */
  reset(): void {
    this.columns.clear();
    this.wordRows.clear();
    this.expanded.clear();
  }
}

/** Order of view positions to refine outward from the viewport: `center, center+1, center-1, …`. */
export function* outward(center: number, radius: number, size: number): Generator<number> {
  if (size <= 0) return;
  const c = Math.min(Math.max(0, center), size - 1);
  yield c;
  for (let d = 1; d <= radius; d++) {
    const a = c + d;
    const b = c - d;
    if (a >= size && b < 0) return;
    if (a < size) yield a;
    if (b >= 0) yield b;
  }
}
