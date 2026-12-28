import { describe, expect, it } from "vitest";
import {
  charRows,
  columnsPerRow,
  displayColumns,
  measureColumns,
} from "@ctrl-k/lapis-react/lib/log-wrap";
import { createWordWrapper, type PretextModule } from "@ctrl-k/lapis-react/lib/log-wrap-word";

describe("displayColumns", () => {
  it("counts ASCII", () => {
    expect(displayColumns("hello")).toBe(5);
    expect(displayColumns("")).toBe(0);
  });
  it("advances tabs to multiples of 8", () => {
    expect(displayColumns("\t")).toBe(8);
    expect(displayColumns("ab\tc")).toBe(9);
    expect(displayColumns("12345678\tx")).toBe(17);
  });
  it("counts CJK and fullwidth as 2", () => {
    expect(displayColumns("日本語")).toBe(6);
    expect(displayColumns("한글")).toBe(4);
    expect(displayColumns("Ａ")).toBe(2);
  });
  it("counts emoji as 2 and ZWJ sequences as one glyph", () => {
    expect(displayColumns("😀")).toBe(2);
    expect(displayColumns("✅")).toBe(2);
    expect(displayColumns("👨‍👩‍👧")).toBe(2);
    expect(displayColumns("👍🏽")).toBe(2);
  });
  it("counts combining marks as 0", () => {
    expect(displayColumns("e\u0301")).toBe(1);
    expect(displayColumns("a\u200bb")).toBe(2);
    expect(displayColumns("\ufe0f")).toBe(0);
  });
  it("flags what it cannot size", () => {
    expect(measureColumns("abc").unsure).toBe(false);
    expect(measureColumns("日本").unsure).toBe(false);
    expect(measureColumns("שלום").unsure).toBe(true);
    expect(measureColumns("a\u202eb").unsure).toBe(true);
  });
});

describe("row maths", () => {
  it("columnsPerRow", () => {
    expect(columnsPerRow(800, 7.2)).toBe(111);
    expect(columnsPerRow(3, 7)).toBe(1);
    expect(columnsPerRow(0, 7)).toBe(1);
    expect(columnsPerRow(100, 0)).toBe(1);
  });
  it("charRows", () => {
    expect(charRows(0, 80)).toBe(1);
    expect(charRows(80, 80)).toBe(1);
    expect(charRows(81, 80)).toBe(2);
    expect(charRows(240, 80)).toBe(3);
  });
});

function fakePretext() {
  const calls: { prepare: number; layout: number; clear: number; letterSpacing?: number } = { prepare: 0, layout: 0, clear: 0 };
  const mod: PretextModule = {
    prepare(text, _font, options) {
      calls.prepare++;
      calls.letterSpacing = options?.letterSpacing;
      return text;
    },
    layout(prepared, width) {
      calls.layout++;
      const per = Math.floor(width / 10);
      return { lineCount: Math.ceil((prepared as string).length / per), height: 0 };
    },
    clearCache() {
      calls.clear++;
    },
    setLocale() {},
  };
  return { mod, calls };
}

describe("createWordWrapper", () => {
  it("returns row counts and reuses prepared texts across widths", () => {
    const { mod, calls } = fakePretext();
    const w = createWordWrapper({ font: "12px X", lineHeight: 18 }, mod);
    expect(w.rows(1, "x".repeat(100), 100)).toBe(10);
    expect(w.rows(1, "x".repeat(100), 200)).toBe(5);
    expect(calls.prepare).toBe(1);
    expect(w.rows(1, "short", 100)).toBe(1);
    expect(calls.prepare).toBe(2);
    expect(w.rows(2, "", 100)).toBe(1);
  });
  it("passes the letter spacing on", () => {
    const { mod, calls } = fakePretext();
    createWordWrapper({ font: "12px X", lineHeight: 18, letterSpacing: 1.44 }, mod).rows(1, "a", 100);
    expect(calls.letterSpacing).toBe(1.44);
  });
  it("evicts the least recently used entry", () => {
    const { mod, calls } = fakePretext();
    const w = createWordWrapper({ font: "f", lineHeight: 1, cacheSize: 2 }, mod);
    w.rows(1, "a", 100);
    w.rows(2, "b", 100);
    w.rows(1, "a", 100);
    w.rows(3, "c", 100);
    expect(w.size).toBe(2);
    expect(calls.prepare).toBe(3);
    w.rows(2, "b", 100);
    expect(calls.prepare).toBe(4);
    w.rows(3, "c", 100);
    expect(calls.prepare).toBe(4);
  });
  it("clear empties the cache and Pretext's", () => {
    const { mod, calls } = fakePretext();
    const w = createWordWrapper({ font: "f", lineHeight: 1 }, mod);
    w.rows(1, "a", 100);
    w.clear();
    expect(w.size).toBe(0);
    expect(calls.clear).toBe(1);
  });
});
