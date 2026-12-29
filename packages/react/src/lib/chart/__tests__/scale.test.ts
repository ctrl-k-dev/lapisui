import { describe, expect, it } from "vitest";

import { findExtent, type ChartRow } from "../data";
import { axisTicks } from "../scale";

describe("axisTicks", () => {
  it.each<[min: number, max: number, ticks: number[]]>([
    // Ends at the first tick past the data, not at a fixed number of ticks.
    [0, 2.73, [0, 1, 2, 3]],
    [0, 3.6, [0, 1, 2, 3, 4]],
    [0, 4.1, [0, 1, 2, 3, 4, 5]],
    [0, 8, [0, 2, 4, 6, 8]],
    [0, 12, [0, 2.5, 5, 7.5, 10, 12.5]],
    [0, 1650, [0, 500, 1000, 1500, 2000]],
    [0, 2050, [0, 500, 1000, 1500, 2000, 2500]],
    // Exactly at a tick.
    [0, 1, [0, 0.2, 0.4, 0.6, 0.8, 1]],
    [0, 1000, [0, 200, 400, 600, 800, 1000]],
    // Below zero, and on both sides of it.
    [-2.73, 0, [-3, -2, -1, 0]],
    [-2.73, 1, [-3, -2, -1, 0, 1]],
    [-1, 9, [-2.5, 0, 2.5, 5, 7.5, 10]],
    [-500, 9000, [-2500, 0, 2500, 5000, 7500, 10000]],
    // Zero is always there.
    [5, 8, [0, 2, 4, 6, 8]],
    [-8, -5, [-8, -6, -4, -2, 0]],
    // Without float noise: 3 * 0.05 is 0.15000000000000002, and 0.1 + 0.2 is not past 0.3.
    [0, 0.23, [0, 0.05, 0.1, 0.15, 0.2, 0.25]],
    [0, 0.1 + 0.2, [0, 0.1, 0.2, 0.3]],
    // Tiny and huge.
    [0, 1e-7, [0, 2e-8, 4e-8, 6e-8, 8e-8, 1e-7]],
    [0, 3e-7, [0, 1e-7, 2e-7, 3e-7]],
    [0, 7e21, [0, 2e21, 4e21, 6e21, 8e21]],
    // Nothing to measure.
    [0, 0, [0, 1]],
    [NaN, NaN, [0, 1]],
  ])("from %s to %s", (min, max, ticks) => {
    expect(axisTicks(min, max)).toEqual(ticks);
  });

  it("stays finite at the ends of the number range", () => {
    for (const value of [Number.MIN_VALUE, 1e-299, 1e299, Number.MAX_VALUE, Infinity]) {
      for (const ticks of [axisTicks(0, value), axisTicks(-value, value)]) {
        expect(ticks.length).toBeGreaterThan(1);
        expect(ticks.length).toBeLessThanOrEqual(6);
        expect(ticks.every(Number.isFinite)).toBe(true);
        expect(ticks).toContain(0);
      }
    }
  });
});

describe("findExtent", () => {
  const rows = [
    [3, -2, 4],
    [null, 5, -6],
  ].map(([s0, s1, s2], category) => ({ category, raw: category, s0, s1, s2 }) as ChartRow);

  it("reaches as far as the marks", () => {
    expect(findExtent(rows, 3, undefined)).toEqual({ min: -6, max: 5, hasValues: true });
    expect(findExtent(rows, 3, "apart")).toEqual({ min: -6, max: 7, hasValues: true });
    expect(findExtent(rows, 3, "running")).toEqual({ min: -1, max: 5, hasValues: true });
  });

  it("includes zero, also without a value", () => {
    expect(findExtent(rows.slice(1), 1, undefined)).toEqual({ min: 0, max: 0, hasValues: false });
    expect(findExtent([], 3, undefined)).toEqual({ min: 0, max: 0, hasValues: false });
    expect(findExtent(rows, 0, "running")).toEqual({ min: 0, max: 0, hasValues: false });
    expect(findExtent(rows.slice(0, 1), 1, undefined)).toEqual({ min: 0, max: 3, hasValues: true });
  });
});
