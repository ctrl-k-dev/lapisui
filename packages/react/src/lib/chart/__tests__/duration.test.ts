import { describe, expect, it } from "vitest";

import { createValueFormatters } from "../data";
import { createDurationFormatter, createShortDurationFormatter } from "../duration";
import { axisTicks } from "../scale";

const seconds = createDurationFormatter("second", "en", "narrow");
const clean = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

describe("createDurationFormatter", () => {
  it.each<[value: number, label: string]>([
    [9828, "2h 44m"],
    [90, "1m 30s"],
    [45, "45s"],
    // Parts that are zero are left out.
    [3600, "1h"],
    [86400, "1d"],
    [86400 * 3 + 120, "3d"],
    // Rounded first, so a part never reaches the next unit.
    [3599.7, "1h"],
    [3599.4, "59m 59s"],
    [86399, "1d"],
    [7199, "2h"],
    [86400 * 2 - 60, "2d"],
    [59.96, "1m"],
    [0.9996, "1s"],
    // Three digits below a minute.
    [12.44, "12.4s"],
    [59.7, "59.7s"],
    [1.234, "1.23s"],
    [0.35, "350ms"],
    [0.01234, "12.3ms"],
    [0.00000012345, "0.000123ms"],
    // Days don't become weeks.
    [86400 * 1200 + 3600 * 5, "1,200d 5h"],
    // One sign.
    [-9828, "-2h 44m"],
    [-0.35, "-350ms"],
    [0, "0s"],
    [-0, "0s"],
  ])("writes %s seconds as %s", (value, label) => {
    expect(seconds(value)).toBe(label);
  });

  it.each([
    ["millisecond", 5400000, "1h 30m", "0ms"],
    ["minute", 90, "1h 30m", "0m"],
    ["hour", 1.5, "1h 30m", "0h"],
    ["day", 3.6, "3d 14h", "0d"],
    ["day", 0.2, "4h 48m", "0d"],
  ] as const)("reads %s", (unit, value, label, zero) => {
    const format = createDurationFormatter(unit, "en", "narrow");
    expect([format(value), format(0)]).toEqual([label, zero]);
  });

  it.each([
    ["en", "2h 44m", "3d 14h", "2 hours, 44 minutes"],
    ["fr", "2h 44min", "3j 14h", "2 heures et 44 minutes"],
    ["ja", "2h44m", "3d14h", "2 時間 44 分"],
    // Kept right to left in the plot, which is not.
    ["ar", "\u20672 س و44 د\u2069", "\u20673 ي و14 س\u2069", "\u2067ساعتان و44 دقيقة\u2069"],
  ])("takes its words from the locale %s", (locale, hours, days, long) => {
    const narrow = createDurationFormatter("second", locale, "narrow");
    expect([clean(narrow(9828)), clean(narrow(311040))]).toEqual([hours, days]);
    expect(clean(createDurationFormatter("second", locale, "long")(9828))).toBe(long);
  });

  it.each([
    [9828, "2.7h"],
    [7200, "2h"],
    [3598, "1h"],
    [-311040, "-3.6d"],
    [12.44, "12.4s"],
    [59.97, "1m"],
    [0, "0s"],
  ])("writes %s seconds in one unit", (value, label) => {
    expect(createShortDurationFormatter("second", "en", seconds)(value)).toBe(label);
  });

  it("is short everywhere but in the text for screen readers", () => {
    const { value, axis, spoken } = createValueFormatters({ style: "duration", unit: "second" }, "en");
    expect([value(9828), axis(9828), spoken(9828)]).toEqual(["2h 44m", "2h 44m", "2 hours, 44 minutes"]);
    const other = createValueFormatters({ style: "unit", unit: "millisecond" }, "en");
    expect([other.value(1200), other.axis(1200), other.spoken(1200)]).toEqual(["1,200 ms", "1.2K ms", "1,200 ms"]);
  });
});

describe("axisTicks of durations", () => {
  type Unit = "millisecond" | "second" | "minute" | "hour" | "day";

  it.each<[unit: Unit, min: number, max: number, labels: string]>([
    ["second", 0, 9828, "0h 1h 2h 3h"],
    ["second", 0, 45, "0s 10s 20s 30s 40s 50s"],
    ["second", 0, 70, "0s 15s 30s 45s 1m 1m15s"],
    ["second", 0, 3, "0s 1s 2s 3s"],
    ["millisecond", 0, 0.35, "0ms 0.1ms 0.2ms 0.3ms 0.4ms"],
    ["millisecond", 0, 342, "0ms 100ms 200ms 300ms 400ms"],
    ["millisecond", 0, 1650, "0ms 500ms 1s 1.5s 2s"],
    ["minute", 0, 47, "0m 10m 20m 30m 40m 50m"],
    ["minute", 0, 100, "0m 30m 1h 1h30m 2h"],
    // Across a day.
    ["hour", 0, 2.73, "0h 1h 2h 3h"],
    ["hour", 0, 12, "0h 3h 6h 9h 12h"],
    ["hour", 0, 20, "0h 6h 12h 18h 1d"],
    ["hour", 0, 55, "0h 12h 1d 1d12h 2d 2d12h"],
    ["minute", 0, 6000, "0d 1d 2d 3d 4d 5d"],
    ["day", 0, 0.2, "0h 1h 2h 3h 4h 5h"],
    ["day", 0, 3.6, "0d 1d 2d 3d 4d"],
    ["day", 0, 8, "0d 2d 4d 6d 8d"],
    ["day", 0, 45, "0d 10d 20d 30d 40d 50d"],
    ["day", 0, 480, "0d 100d 200d 300d 400d 500d"],
    // Exactly at a tick.
    ["second", 0, 7200, "0m 30m 1h 1h30m 2h"],
    ["hour", 0, 1 / 3, "0m 5m 10m 15m 20m"],
    ["day", 0, 1, "0h 6h 12h 18h 1d"],
    // Below zero, and on both sides of it.
    ["second", -5400, 0, "-1h30m -1h -30m 0m"],
    ["hour", -7, 13, "-12h -6h 0h 6h 12h 18h"],
    ["minute", 30, 50, "0m 10m 20m 30m 40m 50m"],
    // Nothing to measure.
    ["second", 0, 0, "0s 1s"],
    ["day", 0, 0, "0d 1d"],
  ])("in %ss from %s to %s", (unit, min, max, labels) => {
    const ticks = axisTicks(min, max, unit);
    const format = createDurationFormatter(unit, "en", "narrow");
    const step = ticks[1]! - ticks[0]!;
    expect(ticks.map((tick) => format(tick, step).replace(" ", "")).join(" ")).toBe(labels);
  });

  it("gives ticks in the unit of the data, without float noise", () => {
    expect(axisTicks(0, 20, "hour")).toEqual([0, 6, 12, 18, 24]);
    expect(axisTicks(0, 1, "day")).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(axisTicks(0, 0.00025, "second")).toEqual([0, 0.00005, 0.0001, 0.00015, 0.0002, 0.00025]);
    expect(axisTicks(0, 1 / 3, "hour").at(-1)).toBe(1 / 3);
  });

  it("takes round steps, and at most five, at any size", () => {
    for (const unit of ["millisecond", "second", "minute", "hour", "day"] as const) {
      const format = createDurationFormatter(unit, "en", "narrow");
      for (let max = 1e-6; max < 1e6; max *= 1.37) {
        for (const min of [0, -max / 3, -max]) {
          const ticks = axisTicks(min, max, unit);
          expect(ticks).toContain(0);
          expect(ticks.length).toBeLessThanOrEqual(6);
          expect(ticks[0]).toBeLessThanOrEqual(min);
          expect(ticks.at(-1)! * (1 + 1e-8)).toBeGreaterThanOrEqual(max);
          expect(new Set(ticks.map((tick) => format(tick))).size).toBe(ticks.length);
        }
      }
      for (const value of [Number.MIN_VALUE, 1e299, Number.MAX_VALUE, Infinity]) {
        const ticks = axisTicks(-value, value, unit);
        expect(ticks.length).toBeGreaterThan(1);
        expect(ticks.length).toBeLessThanOrEqual(6);
        expect(ticks.every(Number.isFinite)).toBe(true);
      }
    }
  });
});
