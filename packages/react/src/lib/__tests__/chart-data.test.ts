import { describe, expect, it } from "vitest";

import {
  buildRows,
  buildSlices,
  createValueFormatters,
  findTextColumn,
  formatCategory,
  humanizeKey,
  resolveChartState,
  resolveSeries,
  toValue,
} from "../chart-data";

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

describe("resolveChartState", () => {
  const rows = [{ a: 1 }];
  it.each([
    ["data", rows, undefined, "ready", false, false],
    ["no data rows", [], undefined, "empty", false, false],
    ["pending", undefined, { data: undefined, isPending: true }, "loading", false, false],
    ["bare undefined query", undefined, { data: undefined }, "loading", false, false],
    ["settled without data", undefined, { data: undefined, isPending: false }, "empty", false, false],
    ["error", undefined, { data: undefined, error: new Error("x") }, "error", false, false],
    ["error beats pending", undefined, { data: undefined, isPending: true, error: "x" }, "error", false, false],
    ["null error", undefined, { data: rows, error: null }, "ready", false, false],
    ["failed refresh", undefined, { data: rows, error: "x" }, "ready", true, false],
    ["failed refresh of no rows", undefined, { data: [], error: "x" }, "empty", true, false],
    ["refetching", undefined, { data: rows, isFetching: true }, "ready", false, true],
  ] as const)("%s", (_name, data, query, status, failedRefresh, busy) => {
    expect(resolveChartState(data, query)).toMatchObject({ status, failedRefresh, busy });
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
