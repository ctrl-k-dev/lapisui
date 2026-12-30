import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  contrastColor,
  contrastRatio,
  hsvaToOklch,
  oklchToHex,
  oklchToHsva,
  toHex,
  findColor,
  hsvaToHex,
  isVivid,
  LAPIS_PALETTE,
  limitChroma,
  oklchText,
  parsePalette,
  readColor,
  srgbEdge,
  PALETTE,
  formatColor,
  lapisColor,
  parseColor,
  parseHex,
  SHADES,
} from "@ctrl-k/lapis-react/lib/color";

describe("parseHex", () => {
  it.each([
    ["#205cfc", "#205cfc"],
    ["205CFC", "#205cfc"],
    ["  #205cfc \n", "#205cfc"],
    ["#Fa0", "#ffaa00"],
    ["#205cfc80", "#205cfc80"],
    ["#205cfcFF", "#205cfc"],
    ["#ffffffff", "#ffffff"],
  ])("reads %j", (text, hex) => expect(parseHex(text)).toBe(hex));

  it.each(["", "#", "#12", "#1234", "#12345", "#1234567", "#123456789", "red", "#ggg", "##123456"])("rejects %j", (text) =>
    expect(parseHex(text)).toBeNull(),
  );
});

const hexToHsva = (hex: string, previous?: Parameters<typeof oklchToHsva>[1]) => oklchToHsva(parseColor(hex)!, previous);

describe("HSVA", () => {
  it("moves no channel by more than a rounding step through OKLCH, wherever the sliders stand", () => {
    const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    let furthest = 0;
    for (let h = 0; h <= 360; h += 9)
      for (let s = 0; s <= 100; s++)
        for (let v = 0; v <= 100; v++) {
          const color = { h, s, v, a: 100 };
          const direct = channels(hsvaToHex(color));
          channels(oklchToHex(hsvaToOklch(color))).forEach((n, i) => {
            furthest = Math.max(furthest, Math.abs(n - direct[i]!));
          });
        }
    // Only where a channel falls halfway between two steps.
    expect(furthest).toBeLessThanOrEqual(1);
  });

  it("survives a round trip from any hex", () => {
    let seed = 1;
    const byte = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed % 256).toString(16).padStart(2, "0");
    };
    for (let i = 0; i < 20_000; i++) {
      const hex = `#${byte()}${byte()}${byte()}`;
      expect(hsvaToHex(hexToHsva(hex))).toBe(hex);
    }
    for (let a = 0; a < 255; a++) {
      const hex = `#205cfc${a.toString(16).padStart(2, "0")}`;
      expect(hsvaToHex(hexToHsva(hex))).toBe(hex);
    }
  });

  it("converts known colors", () => {
    const red = hexToHsva("#ff0000");
    expect([red.h % 360, red.s, red.v, red.a].map((n) => Number(n.toFixed(2)) % 360)).toEqual([0, 100, 100, 100]);
    expect(hexToHsva("#00ff00").h).toBeCloseTo(120, 2);
    expect(hexToHsva("#0000ff").h).toBeCloseTo(240, 2);
    expect(hsvaToHex({ h: 360, s: 100, v: 100, a: 100 })).toBe("#ff0000");
    expect(hsvaToHex({ h: 60, s: 50, v: 100, a: 50 })).toBe("#ffff8080");
  });

  it("takes what a grey and black don't hold from the previous color", () => {
    const previous = { h: 200, s: 70, v: 50, a: 100 };
    expect(hexToHsva("#808080", previous)).toMatchObject({ h: 200, s: 0 });
    expect(hexToHsva("#000000", previous)).toMatchObject({ h: 200, s: 70, v: 0 });
  });
});

describe("parseColor and formatColor", () => {
  it.each([
    ["#205CFC", "#205cfc"],
    ["rgb(16 72 230)", "#1048e6"],
    ["RGB( 16, 72, 230 )", "#1048e6"],
    ["rgba(16, 72, 230, 0.5)", "#1048e680"],
    ["rgb(100% 0% 0% / 50%)", "#ff000080"],
    ["rgb(300 -5 0)", "#ff0000"],
    ["hsl(120 100% 50%)", "#00ff00"],
    ["hsl(120deg, 100%, 50%)", "#00ff00"],
    ["hsl(-240 100 50)", "#00ff00"],
    ["hsl(0 0% 0%)", "#000000"],
    ["oklch(1 0 0)", "#ffffff"],
    ["oklch(62.8% 0.2577 29.23)", "#ff0000"],
    ["oklch(0% 0 0 / 1)", "#000000"],
  ])("reads %j", (text, hex) => expect(toHex(text)).toBe(hex));

  it.each(["", "rgb(1 2)", "rgb(1 2 3 4 5)", "rgb(1 2 3", "hsl(a b c)", "lab(50% 0 0)", "red", "rgb()"])("rejects %j", (text) =>
    expect(parseColor(text)).toBeNull(),
  );

  it("keeps an oklch() outside sRGB as it is, and clips it only as a hex", () => {
    expect(parseColor("oklch(70% 0.4 150 / 50%)")).toEqual({ l: 0.7, c: 0.4, h: 150, a: 50 });
    // The hex that browsers show for it, and that Tailwind lists for this orange.
    expect(toHex("oklch(0.646 0.222 41.116)")).toBe("#f54900");
  });

  it("writes text that reads back as the same color", () => {
    expect(formatColor("#1048e6", "rgb")).toBe("rgb(16 72 230)");
    expect(formatColor("#1048e680", "rgb")).toBe("rgb(16 72 230 / 50%)");
    expect(formatColor("#00ff00", "hsl")).toBe("hsl(120 100% 50%)");
    expect(formatColor("#808080", "oklch")).toBe("oklch(0.6 0 0)");
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647);
    for (let i = 0; i < 20_000; i++) {
      const hex = parseHex(`#${(next() % 2 ** 24).toString(16).padStart(6, "0")}${i % 2 ? "" : (next() % 256).toString(16).padStart(2, "0")}`)!;
      for (const format of ["rgb", "hsl", "oklch"] as const) expect(toHex(formatColor(hex, format)), hex).toBe(hex);
    }
  });
});

describe("contrast", () => {
  it("follows WCAG", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  it("puts a legible mark on every palette color", () => {
    for (const { colors } of PALETTE)
      for (const { hex } of colors) expect(contrastRatio(hex, contrastColor(hex)), hex).toBeGreaterThanOrEqual(4.5);
  });
});

describe("PALETTE", () => {
  it("matches the color tokens", () => {
    const tokens = JSON.parse(readFileSync(resolve("../tokens/tokens/primitive/color.json"), "utf8"));
    for (const { hue, colors } of PALETTE)
      expect(colors.map(({ color: { l, c, h } }) => `oklch(${l} ${c} ${h})`), hue).toEqual(
        SHADES.map((shade) => tokens[hue.toLowerCase()][shade].$value),
      );
  });

  it("has no color twice, each with a plain name and a token name", () => {
    expect(new Set(PALETTE.flatMap(({ colors }) => colors.map(({ hex }) => hex))).size).toBe(9 * 11);
    expect(lapisColor("#205cfc")).toMatchObject({ name: "Blue", token: "blue-600" });
    expect(lapisColor("#1048e6")).toMatchObject({ name: "Dark blue", token: "blue-700" });
    expect(lapisColor("#f9fafb")).toMatchObject({ name: "Very light gray", token: "neutral-50" });
    expect(lapisColor("#205cfd")).toBeUndefined();
  });
});

describe("Display P3", () => {
  it("writes an oklch() that reads back as itself", () => {
    for (const text of ["oklch(0.546 0.245 264)", "oklch(0.7 0.4 150 / 50%)", "oklch(0.123456789 0.0000001 359.999 / 33.3%)"])
      expect(oklchText(parseColor(oklchText(parseColor(text)!))!)).toBe(oklchText(parseColor(text)!));
    expect(oklchText(parseColor("oklch(62.8% 0.25 29deg / 0.07)")!)).toBe("oklch(0.628 0.25 29 / 7%)");
    expect(oklchText({ l: 0.5, c: 0.1, h: 360, a: 100 })).toBe("oklch(0.5 0.1 0)");
    for (const cell of LAPIS_PALETTE.rows.flat()) expect(oklchText(parseColor(cell.code)!)).toBe(cell.code);
  });

  it("rounds a hex to an oklch() that is still that hex", () => {
    let seed = 3;
    for (let i = 0; i < 20_000; i++) {
      seed = (seed * 48271) % 2147483647;
      const hex = parseHex(`#${(seed % 2 ** 24).toString(16).padStart(6, "0")}${i % 2 ? "" : (i % 256).toString(16).padStart(2, "0")}`)!;
      const code = oklchText(readColor(hex)!);
      expect(code.length).toBeLessThanOrEqual(36);
      expect(toHex(code)).toBe(hex);
    }
  });

  it("has its own HSV, which goes further than that of sRGB", () => {
    const red = hsvaToOklch({ h: 0, s: 100, v: 100, a: 100 }, true);
    expect(red.l).toBeCloseTo(0.6486, 3);
    expect(red.c).toBeCloseTo(0.2995, 3);
    expect(isVivid(red)).toBe(true);
    const back = oklchToHsva(red, undefined, true);
    expect([back.h % 360, back.s, back.v].map(Math.round)).toEqual([0, 100, 100]);
    expect(isVivid(parseColor("#ff0000")!)).toBe(false);
  });

  it("limits only the chroma, to what is in reach", () => {
    const { l, c, h } = limitChroma({ l: 0.7, c: 0.4, h: 150, a: 50 });
    expect([l, h]).toEqual([0.7, 150]);
    expect(c).toBeGreaterThan(0.2);
    expect(c).toBeLessThan(0.4);
    expect(limitChroma({ l: 0.7, c, h, a: 100 }).c).toBe(c);
    expect(limitChroma({ l: 1, c: 0.4, h: 150, a: 100 }).c).toBe(0);
    expect(limitChroma({ l: 0, c: 0.4, h: 150, a: 100 }).c).toBe(0);
    // Everything in Display P3 fits on the slider.
    for (let hue = 0; hue < 360; hue += 2)
      for (let light = 0; light <= 1; light += 0.02) expect(limitChroma({ l: light, c: 1, h: hue, a: 100 }).c).toBeLessThan(0.37);
  });

  it("draws the edge of sRGB from the top left down, with sRGB on its left", () => {
    for (let h = 0; h < 360; h += 15) {
      const edge = srgbEdge(h);
      expect(edge[0]![1]).toBe(100);
      edge.forEach(([s, v], i) => {
        if (i) expect(v).toBeLessThan(edge[i - 1]![1]);
        expect(isVivid(hsvaToOklch({ h, s: Math.max(0, s - 1), v, a: 100 }, true))).toBe(false);
      });
      expect(edge.at(-1)![0]).toBeGreaterThan(60);
    }
  });
});

describe("parsePalette", () => {
  const colors = (n: number, prefix = "C") => Array.from({ length: n }, (_, i) => ({ name: `${prefix}${i}`, color: `rgb(${i} 0 0)` }));
  const lengths = (palette: Parameters<typeof parsePalette>[0]) => parsePalette(palette).rows.map((row) => row.length);

  it("lays out nine to a row, and an inner list as a row of its own", () => {
    expect(lengths(colors(11))).toEqual([9, 2]);
    expect(lengths([colors(3), colors(11), [], colors(1)])).toEqual([3, 9, 2, 1]);
    expect(lengths([])).toEqual([]);
    expect(lengths([[]])).toEqual([]);
    expect(parsePalette([colors(3), colors(2)]).rows.flat().map((cell) => cell.index)).toEqual([0, 1, 2, 3, 4]);
  });

  it("finds by hex in sRGB, and exactly or by the hex it was made from when wide", () => {
    const token = lapisColor("#205cfc")!;
    const hex = readColor("#205cfc")!;
    const near = { ...token.color, c: token.color.c + 0.0001 };
    expect(oklchToHex(near)).toBe("#205cfc");
    for (const wide of [true, false]) {
      expect(findColor(LAPIS_PALETTE, token.color, wide)).toBe(token);
      expect(findColor(LAPIS_PALETTE, { ...hex, a: 50 }, wide)).toBe(token);
      expect(findColor(LAPIS_PALETTE, near, wide)).toBe(wide ? undefined : token);
    }
  });
});
