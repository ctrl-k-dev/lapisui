import { createElement } from "react";
import { describe, expect, it } from "vitest";

import {
  buildRows,
  buildSlices,
  createValueFormatters,
  findTextColumn,
  formatCategory,
  humanizeKey,
  resolveSeries,
  sameChartProps,
  toValue,
  usesFontFace,
} from "../data";

describe("humanizeKey", () => {
  it.each([
    ["new", "New"],
    ["returningUsers", "Returning users"],
    ["returning_users", "Returning users"],
    ["http.status-code", "Http status code"],
    ["p95Latency", "P95 latency"],
    ["userID", "User ID"],
    ["HTTPRequests", "HTTP requests"],
    ["TOTAL_USERS", "Total users"],
    ["API", "API"],
    ["p95 (ms)", "P95 (ms)"],
    ["Net Revenue", "Net Revenue"],
    ["v1.2", "V1.2"],
    ["_", "_"],
    ["", ""],
  ])("%s becomes %s", (key, label) => {
    expect(humanizeKey(key)).toBe(label);
  });
});

describe("createValueFormatters", () => {
  it("defaults to locale numbers, and compact ticks that stay exact", () => {
    const { value, axis } = createValueFormatters(undefined, "en-US");
    expect(value(12345.5)).toBe("12,345.5");
    expect(axis(1500)).toBe("1.5K");
    expect(axis(1650)).toBe("1.65K");
    expect(axis(0.125)).toBe("0.125");
    expect(createValueFormatters(undefined, "de-DE").value(1234.5)).toBe("1.234,5");
  });

  it("keeps the options on the axis, and the caller's own digits and notation", () => {
    const { value, axis } = createValueFormatters({ style: "currency", currency: "USD" }, "en-US");
    expect(value(1200)).toBe("$1,200.00");
    expect(axis(1200)).toBe("$1.2K");
    expect(createValueFormatters({ style: "percent" }, "en-US").axis(0.125)).toBe("12.5%");
    expect(createValueFormatters({ maximumFractionDigits: 0 }, "en-US").axis(1650)).toBe("2K");
    expect(createValueFormatters({ notation: "standard" }, "en-US").axis(1650)).toBe("1,650");
  });

  it("uses a function for both", () => {
    const { value, axis } = createValueFormatters((n) => `${n} ms`, "en-US");
    expect([value(1200), axis(1200)]).toEqual(["1200 ms", "1200 ms"]);
  });
});

describe("resolveSeries", () => {
  const colors = (input: Parameters<typeof resolveSeries>[0]) => resolveSeries(input).map((s) => s.color);

  it("takes colors in order and the muted color past five", () => {
    expect(colors(["a", "b", "c", "d", "e", "f", "g"])).toEqual([
      "var(--chart-1)",
      "var(--chart-2)",
      "var(--chart-3)",
      "var(--chart-4)",
      "var(--chart-5)",
      "var(--muted-foreground)",
      "var(--muted-foreground)",
    ]);
  });

  it("pins tones, and never gives a pinned color to another series", () => {
    expect(colors([{ key: "b", tone: 2 }, { key: "c", tone: 3 }])).toEqual(["var(--chart-2)", "var(--chart-3)"]);
    expect(colors([{ key: "a", tone: 2 }, "b", "c"])).toEqual(["var(--chart-2)", "var(--chart-1)", "var(--chart-3)"]);
  });

  it("gives every series its own cue, even with a tone pinned twice", () => {
    const cues = resolveSeries([{ key: "a", tone: 1 }, { key: "b", tone: 1 }, "c", "d", "e", "f", "g"]).map((s) => s.cue);
    expect(new Set(cues).size).toBe(7);
  });

  it("uses safe ids and readable labels", () => {
    expect(resolveSeries(["p95 (ms)", { key: "a.b", label: "AB" }])).toMatchObject([
      { id: "s0", key: "p95 (ms)", label: "P95 (ms)" },
      { id: "s1", key: "a.b", label: "AB" },
    ]);
  });
});

describe("buildRows", () => {
  it("copies only the category and the series, under safe names", () => {
    const rows = buildRows([{ m: "Jan", "a.b c": 1, fill: "red", style: "x" }], "m", ["a.b c"]);
    expect(rows).toEqual([{ category: "Jan", raw: "Jan", s0: 1 }]);
  });

  it("turns anything that is not a finite number into a gap", () => {
    const data = [{ m: 1, v: null }, { m: 2 }, { m: 3, v: NaN }, { m: 4, v: Infinity }, { m: 5, v: "7" }, { m: 6, v: 0 }];
    expect(buildRows(data, "m", ["v"]).map((r) => r.s0)).toEqual([null, null, null, null, null, 0]);
  });

  it("uses times for dates", () => {
    const day = new Date(2026, 0, 1);
    expect(buildRows([{ day }], "day", [])).toEqual([{ category: day.getTime(), raw: day }]);
  });

  it.each([
    ["repeated", ["Jan", "Jan"]],
    ["missing", ["Jan", null]],
    ["object", ["Jan", {}]],
  ])("falls back to row indexes for %s categories", (_name, values) => {
    const rows = buildRows(values.map((m) => ({ m })), "m", []);
    expect(rows.map((r) => r.category)).toEqual([0, 1]);
    expect(rows.map((r) => r.raw)).toEqual(values);
  });
});

describe("buildSlices", () => {
  const rows = (...values: unknown[]) => values.map((v, i) => ({ n: `r${i}`, v }));

  it("keeps five rows as they are", () => {
    const slices = buildSlices(rows(5, 4, 3, 2, 1), "n", "v");
    expect(slices.map((s) => s.color)).toEqual([1, 2, 3, 4, 5].map((n) => `var(--chart-${n})`));
    expect(slices.some((s) => s.other)).toBe(false);
  });

  it("folds all but the four largest, keeps data order, and mutes the rest", () => {
    const slices = buildSlices(rows(1, 50, 2, 40, 30, 60, 3), "n", "v");
    expect(slices.map((s) => [s.raw, s.value, s.other])).toEqual([
      ["r1", 50, false],
      ["r3", 40, false],
      ["r4", 30, false],
      ["r5", 60, false],
      [undefined, 6, true],
    ]);
    expect(slices[4]).toMatchObject({ id: "s4", color: "var(--muted-foreground)" });
  });

  it("drops what a slice cannot show, before counting", () => {
    expect(buildSlices(rows(1, null, -5, 0, undefined, NaN, 2), "n", "v").map((s) => s.value)).toEqual([1, 2]);
    expect(buildSlices(rows(-1, null), "n", "v")).toEqual([]);
  });

  it("folds exactly one row past the limit when values tie", () => {
    expect(buildSlices(rows(1, 1, 1, 1, 1, 1), "n", "v").map((s) => s.value)).toEqual([1, 1, 1, 1, 2]);
  });
});

describe("small helpers", () => {
  it("toValue, formatCategory and findTextColumn", () => {
    expect([toValue(0), toValue("1"), toValue(null)]).toEqual([0, null, null]);
    expect([formatCategory(null), formatCategory(2024), formatCategory(false)]).toEqual(["", "2024", "false"]);
    expect(findTextColumn([{ a: null, b: "1.5" }], ["a", "b"])).toBe("b");
    expect(findTextColumn([{ a: null, b: "1.5" }, { b: 2 }], ["a", "b"])).toBeUndefined();
  });
});

describe("sameChartProps", () => {
  it("compares plain options by value", () => {
    const props = () => ({ series: ["a", { key: "b", tone: 1 }], valueFormat: { style: "unit" }, title: "T" });
    expect(sameChartProps(props(), props())).toBe(true);
    expect(sameChartProps(props(), { ...props(), series: ["a", { key: "b", tone: 2 }] })).toBe(false);
    expect(sameChartProps(props(), { ...props(), series: ["a"] })).toBe(false);
    expect(sameChartProps(props(), { ...props(), locale: "de" })).toBe(false);
    expect(sameChartProps({ locale: undefined }, { legend: undefined })).toBe(false);
    expect(sameChartProps({ series: ["a"] }, { series: { 0: "a" } })).toBe(false);
  });

  it("compares reference lines by value, and dates by time", () => {
    const at = (time: number, label = "Launch") => ({ referenceLines: [{ category: new Date(time), label }] });
    expect(sameChartProps(at(1), at(1))).toBe(true);
    expect(sameChartProps(at(1), at(2))).toBe(false);
    expect(sameChartProps(at(1), at(1, "Release"))).toBe(false);
    expect(sameChartProps(at(1), { referenceLines: [{ category: {}, label: "Launch" }] })).toBe(false);
    expect(sameChartProps(at(1), { referenceLines: [{ category: 1, label: "Launch" }] })).toBe(false);
  });

  it("compares rows, refs and anything that is not plain by identity", () => {
    const row = { x: "a" };
    expect(sameChartProps({ data: [row] }, { data: [row] })).toBe(false);
    expect(sameChartProps({ ref: { current: null } }, { ref: { current: null } })).toBe(false);
    expect(sameChartProps({ locale: new Intl.Locale("en") }, { locale: new Intl.Locale("de") })).toBe(false);
    expect(sameChartProps({ f: () => 1 }, { f: () => 1 })).toBe(false);
  });

  it("does not look inside React elements, which can be cyclic", () => {
    const cyclic = () => {
      const element: Record<string, unknown> = { ...createElement("b") };
      element._owner = element;
      return element;
    };
    const element = cyclic();
    expect(sameChartProps({ title: element }, { title: cyclic() })).toBe(false);
    expect(sameChartProps({ labels: { empty: element } }, { labels: { empty: element } })).toBe(true);
  });
});

describe("usesFontFace", () => {
  const face = (family: string, unicodeRange = "U+0-10FFFF") => ({ family, unicodeRange });
  const stack = `"Inter Variable", 'Segoe UI', system-ui, sans-serif`;

  it("finds the family in the list, quoted or not, in any case", () => {
    for (const family of ["Inter Variable", '"Inter Variable"', "inter variable", "'Segoe UI'", "system-ui"]) {
      expect(usesFontFace(stack, "1K", [face(family)])).toBe(true);
    }
    for (const family of ["Inter", "JetBrains Mono Variable"]) {
      expect(usesFontFace(stack, "1K", [face(family)])).toBe(false);
    }
    expect(usesFontFace(`"A, B", serif`, "1K", [face('"A, B"')])).toBe(true);
    expect(usesFontFace(stack, "1K", [])).toBe(false);
  });

  it("skips a face without the text's characters", () => {
    const latin = face("Inter Variable", "U+0-FF, U+131, U+152-153");
    const cyrillic = face("Inter Variable", "U+301, U+400-45F");
    expect(usesFontFace(stack, "1K", [cyrillic])).toBe(false);
    expect(usesFontFace(stack, "1K", [cyrillic, latin])).toBe(true);
    expect(usesFontFace(stack, "10 \u0434", [cyrillic])).toBe(true);
  });
});
