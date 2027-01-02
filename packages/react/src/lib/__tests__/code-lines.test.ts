import { describe, expect, it } from "vitest";

import { estimateRows, indexLines, lineAtRow, lineEnd, setRows } from "@ctrl-k/lapis-react/lib/code-lines";

const split = (code: string) => {
  const lines = indexLines(code);
  return Array.from({ length: lines.count }, (_, i) => code.slice(lines.starts[i], lineEnd(lines, i)));
};

describe("indexLines", () => {
  it.each(["", "a", "\n", "a\n", "\n\na", "a\r\nb\r\n", "a\rb\n\r\n", "\r", "a\n\r"])("splits %j like split(), less a final terminator", (code) => {
    const expected = code.split(/\r?\n/);
    if (expected.length > 1 && expected.at(-1) === "") expected.pop();
    expect(split(code)).toEqual(expected);
  });

  it("grows past its first guess of the line count", () => {
    const lines = indexLines("\n".repeat(10_000));
    expect(lines.count).toBe(10_000);
    expect(lines.starts[9_999]).toBe(9_999);
  });

  it("measures the widest line in columns", () => {
    expect(indexLines("abc\nab").columns).toBe(3);
    expect(indexLines("a\n\tab").columns).toBe(10);
    expect(indexLines("漢字\nabc").columns).toBe(4);
  });
});

describe("rows of wrapped lines", () => {
  it("estimates, corrects and finds lines", () => {
    const rows = estimateRows(indexLines(`${"x".repeat(25)}\n\nabc\nabc`), 10);
    expect([...rows]).toEqual([0, 3, 4, 5, 6]);
    expect(setRows(rows, new Map([[1, 1]]))).toBe(false);
    expect(setRows(rows, new Map([[0, 2], [2, 4]]))).toBe(true);
    expect([...rows]).toEqual([0, 2, 3, 7, 8]);
    expect([-1, 0, 1, 2, 3, 6, 7, 99].map((row) => lineAtRow(rows, 4, row))).toEqual([0, 0, 0, 1, 2, 2, 3, 3]);
    expect([-1, 2.5, 99].map((row) => lineAtRow(null, 4, row))).toEqual([0, 2, 3]);
  });
});
