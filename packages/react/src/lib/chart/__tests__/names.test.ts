import { describe, expect, it } from "vitest";

import { fitName, textWidth } from "../names";

it("estimates the width of a label", () => {
  expect(textWidth("")).toBe(0);
  expect(textWidth("2,050")).toBe(32);
  expect(textWidth("5万")).toBe(19);
});

describe("fitName", () => {
  // Widths are estimates: 4px for a narrow character or a space, 7 for most, 9 for a capital, 12 for a wide one.
  it.each<[what: string, name: string, width: number, lines: number, expected: string[]]>([
    ["a short name", "Cancelled", 120, 3, ["Cancelled"]],
    ["nothing", "", 120, 3, [""]],
    ["a name that wraps", "Upload rejected, file too large", 120, 3, ["Upload rejected, file ", "too large"]],
    ["no more lines than needed", "Upload rejected, file too large", 400, 3, ["Upload rejected, file too large"]],
    ["extra spaces and line breaks", "  Storage\n quota ", 120, 1, ["Storage quota"]],
    ["no-break spaces", "Limit 10\u00a0000 kB", 50, 3, ["Limit ", "10\u00a0000 ", "kB"]],
    ["a long word", "Internationalization", 60, 3, ["Internatio", "nalization"]],
    ["a long word after a short one", "The internationalization", 60, 3, ["The ", "internatio", "nalization"]],
    ["a cut on one line", "Upload rejected, file too large", 120, 1, ["Upload…too large"]],
    ["a cut on two lines", "Upload rejected, the file is too large", 100, 2, ["Upload rejecte…", "is too large"]],
    ["Japanese", "ファイルが大きすぎます。", 60, 3, ["ファイルが", "大きすぎま", "す。"]],
    ["no closing mark first on a line", "ファイルです。", 72, 2, ["ファイルで", "す。"]],
    ["no small kana first on a line", "許可のないファイル", 72, 2, ["許可のない", "ファイル"]],
    ["Japanese, cut", "ファイルが大きすぎるため拒否", 84, 1, ["ファイ…め拒否"]],
    ["no room at all", "Cancelled", 0, 1, ["…"]],
  ])("%s", (_, name, width, lines, expected) => {
    expect(fitName(name, width, lines)).toEqual(expected);
  });

  it("keeps names with the same start or the same end different", () => {
    for (const [a, b] of [
      ["Upload rejected, file too large", "Upload rejected, file too old"],
      ["Images rejected, file too large", "Videos rejected, file too large"],
    ]) {
      expect(fitName(a!, 120, 1)).not.toEqual(fitName(b!, 120, 1));
    }
  });

  it("never splits an emoji or a letter from its accents", () => {
    const family = "👩‍👩‍👧";
    const accented = "e\u0301";
    for (const glyph of [family, accented, "🇨🇦", "😀"]) {
      for (let width = 0; width < 80; width += 3) {
        for (const lines of [1, 2, 3]) {
          const rest = fitName(glyph.repeat(12), width, lines).join("").replaceAll(glyph, "");
          expect(["", "…"]).toContain(rest);
        }
      }
    }
  });

  it("copes with a name of any length", () => {
    const lines = fitName(`Start ${"x".repeat(100_000)} end`, 120, 3);
    expect(lines).toHaveLength(3);
    expect(lines.join("")).toMatch(/^Start.*….* end$/);
  });
});
