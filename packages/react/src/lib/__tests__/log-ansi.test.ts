import { describe, expect, it } from "vitest";
import {
  ANSI_BOLD,
  ANSI_DIM,
  ANSI_INVERSE,
  ANSI_ITALIC,
  ANSI_UNDERLINE,
  ansiCssColor,
  snapAnsiColor,
  stripAnsi,
  tokenizeAnsi,
} from "@ctrl-k/lapis-react/lib/log-ansi";

const E = "\x1b[";
const t = (s: string, mode: "theme" | "raw" | "strip" = "theme") =>
  tokenizeAnsi(s, mode).map((r) => [r.text, r.fg, r.bg, r.flags]);

describe("tokenizeAnsi", () => {
  it("returns one run for plain text", () => {
    expect(t("hello")).toEqual([["hello", 0, 0, 0]]);
    expect(t("")).toEqual([["", 0, 0, 0]]);
  });
  it("handles flags and their resets", () => {
    expect(t(`${E}1mA${E}22mB`)).toEqual([["A", 0, 0, ANSI_BOLD], ["B", 0, 0, 0]]);
    expect(t(`${E}2;3;4;7mA${E}23;24;27mB${E}22mC`)).toEqual([
      ["A", 0, 0, ANSI_DIM | ANSI_ITALIC | ANSI_UNDERLINE | ANSI_INVERSE],
      ["B", 0, 0, ANSI_DIM],
      ["C", 0, 0, 0],
    ]);
  });
  it("handles basic and bright colours", () => {
    expect(t(`${E}31mA${E}39mB`)).toEqual([["A", 2, 0, 0], ["B", 0, 0, 0]]);
    expect(t(`${E}97;104mA${E}49mB`)).toEqual([["A", 16, 13, 0], ["B", 16, 0, 0]]);
    expect(t(`${E}42mA`)).toEqual([["A", 0, 3, 0]]);
  });
  it("resets everything with 0 and with an empty parameter", () => {
    expect(t(`${E}1;31mA${E}0mB${E}1;31mC${E}mD`)).toEqual([
      ["A", 2, 0, ANSI_BOLD], ["B", 0, 0, 0], ["C", 2, 0, ANSI_BOLD], ["D", 0, 0, 0],
    ]);
  });
  it("snaps 256-colour and truecolor in theme mode", () => {
    expect(t(`${E}38;5;1mA`)[0][1]).toBe(2);
    expect(t(`${E}38;5;9mA`)[0][1]).toBe(10);
    expect(t(`${E}38;5;196mA`)[0][1]).toBe(10); // pure red -> bright red
    expect(t(`${E}38;5;232mA`)[0][1]).toBe(1); // near black
    expect(t(`${E}48;2;250;250;250mA`)[0][2]).toBe(16);
    expect(t(`${E}38;2;0;200;0mA`)[0][1]).toBe(3);
  });
  it("keeps exact values in raw mode", () => {
    const [run] = tokenizeAnsi(`${E}38;5;208mA`, "raw");
    expect(run.fg).toBe(256 + 208);
    expect(ansiCssColor(run.fg, "raw")).toBe("rgb(255 135 0)");
    const [tc] = tokenizeAnsi(`${E}38;2;10;20;30mA`, "raw");
    expect(ansiCssColor(tc.fg, "raw")).toBe("rgb(10 20 30)");
    expect(ansiCssColor(2, "raw")).toBe("rgb(205 0 0)");
    expect(ansiCssColor(2, "theme")).toBe("var(--log-ansi-red)");
    expect(ansiCssColor(0)).toBeUndefined();
  });
  it("strips everything in strip mode", () => {
    expect(t(`${E}31mred${E}0m plain`, "strip")).toEqual([["red plain", 0, 0, 0]]);
  });
  it("merges adjacent runs with equal style", () => {
    expect(t(`a${E}31m${E}31mb${E}31mc${E}0m${E}0md`)).toEqual([["a", 0, 0, 0], ["bc", 2, 0, 0], ["d", 0, 0, 0]]);
  });
  it("strips other CSI sequences", () => {
    expect(stripAnsi(`${E}2K${E}1;1Hx${E}?25ly${E}38;5mz`)).toBe("xyz");
    expect(t(`${E}31m${E}2KA`)).toEqual([["A", 2, 0, 0]]);
  });
  it("strips OSC 8 hyperlinks but keeps the text", () => {
    expect(stripAnsi("\x1b]8;;https://x.y\x07link\x1b]8;;\x07 after")).toBe("link after");
    expect(stripAnsi("\x1b]8;;https://x.y\x1b\\link\x1b]8;;\x1b\\!")).toBe("link!");
  });
  it("copes with malformed sequences", () => {
    expect(stripAnsi("ab\x1b")).toBe("ab");
    expect(stripAnsi("ab\x1b[")).toBe("ab");
    expect(stripAnsi("ab\x1b[31")).toBe("ab");
    expect(stripAnsi("ab\x1b]8;;unterminated")).toBe("ab");
    expect(stripAnsi("a\x1b(Bb")).toBe("ab");
    expect(t(`${E}38;5mA`)).toEqual([["A", 0, 0, 0]]);
    expect(t(`${E}38;5;999mA`)).toEqual([["A", 0, 0, 0]]);
    expect(t(`${E}999mA`)).toEqual([["A", 0, 0, 0]]);
    expect(t(`${E}1;mA`)[0][3]).toBe(0); // empty parameter means reset
  });
  it("only sequences: one empty run", () => {
    expect(t(`${E}31m${E}0m`)).toEqual([["", 0, 0, 0]]);
  });
  it("snapAnsiColor leaves basic codes", () => {
    expect(snapAnsiColor(0)).toBe(0);
    expect(snapAnsiColor(7)).toBe(7);
  });
});
