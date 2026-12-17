import { describe, expect, it } from "vitest";
import { formatCell, getPath, parseJsonLine, parseLogfmt, readFields } from "@ctrl-k/lapis-react/lib/log-json";

describe("getPath", () => {
  const v = { user: { id: 7 }, items: [{ sku: "a" }, { sku: "b" }], "a.b": 1, n: null };
  it("reads dotted paths and indexes", () => {
    expect(getPath(v, "user.id")).toBe(7);
    expect(getPath(v, "items[1].sku")).toBe("b");
    expect(getPath(v, "a.b")).toBe(1);
  });
  it("returns undefined for missing steps", () => {
    expect(getPath(v, "user.name")).toBeUndefined();
    expect(getPath(v, "items[5].sku")).toBeUndefined();
    expect(getPath(v, "n.x")).toBeUndefined();
    expect(getPath(v, "user[0]")).toBeUndefined();
    expect(getPath(null, "a")).toBeUndefined();
    expect(getPath(v, "toString")).toBeUndefined();
  });
});

describe("parseJsonLine", () => {
  it("parses objects", () => {
    expect(parseJsonLine('  {"a":1}')).toEqual({ a: 1 });
  });
  it("rejects everything else", () => {
    expect(parseJsonLine("hello")).toBeUndefined();
    expect(parseJsonLine("[1]")).toBeUndefined();
    expect(parseJsonLine("{bad")).toBeUndefined();
    expect(parseJsonLine("")).toBeUndefined();
  });
});

describe("parseLogfmt", () => {
  it("parses pairs, quotes and bare keys", () => {
    expect(parseLogfmt('level=info msg="hello \\"world\\"" took=3ms ok')).toEqual({
      level: "info", msg: 'hello "world"', took: "3ms", ok: "true",
    });
  });
  it("returns undefined without a pair", () => {
    expect(parseLogfmt("plain text")).toBeUndefined();
  });
  it("handles an unterminated quote and empty values", () => {
    expect(parseLogfmt('a="x y')).toEqual({ a: "x y" });
    expect(parseLogfmt("a= b=1")).toEqual({ a: "", b: "1" });
  });
});

describe("formatCell", () => {
  it("text", () => {
    expect(formatCell(undefined)).toBe("");
    expect(formatCell(null)).toBe("");
    expect(formatCell("x")).toBe("x");
    expect(formatCell(4)).toBe("4");
    expect(formatCell(true)).toBe("true");
    expect(formatCell({ a: 1 })).toBe('{"a":1}');
  });
  it("json", () => {
    expect(formatCell({ a: [1, 2] }, "json")).toBe('{"a":[1,2]}');
    expect(formatCell("s", "json")).toBe('"s"');
  });
  it("number", () => {
    expect(formatCell(1234567.5, "number", "en-US")).toBe("1,234,567.5");
    expect(formatCell("1200", "number", "en-US")).toBe("1,200");
    expect(formatCell("abc", "number")).toBe("abc");
  });
  it("time", () => {
    const out = formatCell("2026-12-17T14:02:31.207Z", "time", "en-US");
    expect(out).toMatch(/^\d\d:\d\d:\d\d\.207$/);
    expect(formatCell(1766000000, "time", "en-US")).toBe(formatCell(1766000000000, "time", "en-US"));
    expect(formatCell("not a time", "time")).toBe("not a time");
  });
});

describe("readFields", () => {
  it("uses common names by default and keeps the rest", () => {
    const r = readFields({ severity: "warn", ts: 5, msg: "hi", a: 1, b: { c: 2 } });
    expect(r).toEqual({ level: "warn", timestamp: 5, message: "hi", rest: [["a", "1"], ["b", '{"c":2}']] });
  });
  it("honours explicit field names, including paths", () => {
    const r = readFields({ lvl: "x", meta: { when: "t", text: "m" }, level: "other" }, { level: "lvl", timestamp: "meta.when", message: "meta.text" });
    expect(r.level).toBe("x");
    expect(r.timestamp).toBe("t");
    expect(r.message).toBe("m");
    expect(r.rest).toEqual([["meta", '{"when":"t","text":"m"}'], ["level", "other"]]);
  });
});
