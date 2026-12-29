import { describe, expect, it } from "vitest";
import { TokenCache, configKey, createLineTokenizer, tokenizeLine } from "@ctrl-k/lapis-react/lib/log-tokenize";

const E = "\x1b[";

describe("tokenizeLine", () => {
  it("returns one run for plain text with no features", () => {
    expect(tokenizeLine("hello")).toEqual([{ text: "hello" }]);
  });
  it("styles ANSI with theme classes", () => {
    expect(tokenizeLine(`a${E}31mb${E}0mc`)).toEqual([
      { text: "a" },
      { text: "b", className: "text-log-ansi-red" },
      { text: "c" },
    ]);
  });
  it("puts the log background colour on every theme fill, whatever text colour was asked for", () => {
    const cls = (codes: string) => tokenizeLine(`${E}${codes}mx`)[0]!.className;
    expect(cls("41")).toBe("text-log-background bg-log-ansi-red");
    expect(cls("31;40")).toBe("text-log-background bg-log-ansi-black");
    expect(cls("2;37;107")).toBe("text-log-background bg-log-ansi-bright-white");
    // Inverse: the text colour becomes the fill.
    expect(cls("7")).toBe("text-log-background bg-log-foreground");
    expect(cls("7;32")).toBe("text-log-background bg-log-ansi-green");
    expect(cls("7;41")).toBe("text-log-background bg-log-foreground");
  });
  it("does not fade coloured dim text in theme mode", () => {
    expect(tokenizeLine(`${E}2;32mx`)[0]!.className).toBe("text-log-ansi-green");
    expect(tokenizeLine(`${E}2mx`)[0]!.className).toBe("text-log-muted");
    expect(tokenizeLine(`${E}2;32mx`, { ansi: "raw" })[0]!.className).toBe("opacity-75");
  });
  it("uses inline style in raw mode and nothing in strip mode", () => {
    const raw = tokenizeLine(`${E}38;2;1;2;3mx`, { ansi: "raw" });
    expect(raw).toEqual([{ text: "x", style: { color: "rgb(1 2 3)" } }]);
    expect(tokenizeLine(`${E}31mx`, { ansi: "strip" })).toEqual([{ text: "x" }]);
  });
  it("applies syntax only when asked", () => {
    expect(tokenizeLine("ERROR x")).toEqual([{ text: "ERROR x" }]);
    const runs = tokenizeLine("ERROR x", { syntax: true });
    expect(runs[0]).toEqual({ text: "ERROR", className: "text-destructive font-semibold" });
    expect(runs[1]).toEqual({ text: " x" });
  });
  it("applies highlight rules (string and RegExp) with tone and className", () => {
    const runs = tokenizeLine("deploy-7f3a took 120 ms", {
      highlights: [{ match: "deploy-7f3a", tone: 1 }, { match: /\d+(?= ms)/, tone: 3, className: "font-semibold" }],
    });
    expect(runs).toEqual([
      { text: "deploy-7f3a", tone: 1 },
      { text: " took " },
      { text: "120", tone: 3, className: "font-semibold" },
      { text: " ms" },
    ]);
  });
  it("priority: highlight over ANSI over syntax", () => {
    // ANSI beats syntax: no syntax colour under an ANSI colour.
    expect(tokenizeLine(`${E}32mERROR${E}0m`, { syntax: true })).toEqual([{ text: "ERROR", className: "text-log-ansi-green" }]);
    // Highlight beats ANSI colour but keeps bold.
    const runs = tokenizeLine(`${E}1;31mERROR${E}0m ok`, { syntax: true, highlights: [{ match: "ERROR", tone: 2 }] });
    expect(runs[0]).toEqual({ text: "ERROR", tone: 2, className: "font-semibold" });
    // Highlight beats syntax.
    expect(tokenizeLine("ERROR", { syntax: true, highlights: [{ match: "ERROR", tone: 5 }] })).toEqual([{ text: "ERROR", tone: 5 }]);
  });
  it("splits a run when a rule covers part of it and merges equal neighbours", () => {
    const runs = tokenizeLine(`${E}31mabcdef`, { highlights: [{ match: "cd", className: "underline" }] });
    expect(runs).toEqual([
      { text: "ab", className: "text-log-ansi-red" },
      { text: "cd", className: "text-log-ansi-red underline" },
      { text: "ef", className: "text-log-ansi-red" },
    ]);
    expect(tokenizeLine("aXbXc", { highlights: [{ match: "X", tone: 1 }, { match: "Y", tone: 2 }] }).map((r) => r.text)).toEqual(["a", "X", "b", "X", "c"]);
  });
  it("highlights match the text without escape codes", () => {
    const runs = tokenizeLine(`he${E}31mll${E}0mo`, { highlights: [{ match: "hello", tone: 1 }] });
    expect(runs).toEqual([{ text: "hello", tone: 1 }]);
  });
  it("ignores empty and zero-length matches", () => {
    expect(tokenizeLine("abc", { highlights: [{ match: "", tone: 1 }, { match: /x*/, tone: 2 }] })).toEqual([{ text: "abc" }]);
  });
  it("createLineTokenizer matches tokenizeLine", () => {
    const opts = { syntax: true };
    expect(createLineTokenizer(opts)("WARN a")).toEqual(tokenizeLine("WARN a", opts));
  });
});

describe("configKey", () => {
  it("compares rules by value", () => {
    const a = configKey({ highlights: [{ match: /a+/i, tone: 1 }, { match: "x" }] });
    const b = configKey({ highlights: [{ match: /a+/i, tone: 1 }, { match: "x" }] });
    expect(a).toBe(b);
    expect(configKey({ highlights: [{ match: /a+/, tone: 1 }] })).not.toBe(configKey({ highlights: [{ match: /a+/i, tone: 1 }] }));
    expect(configKey({ syntax: true })).not.toBe(configKey({}));
    expect(configKey({ ansi: "raw" })).not.toBe(configKey({}));
    expect(configKey({})).toBe(configKey({ ansi: "theme", syntax: false, highlights: [] }));
  });
});

describe("TokenCache", () => {
  const runs = (s: string) => [{ text: s }];
  it("evicts the least recently used entry", () => {
    const c = new TokenCache(2);
    c.set(1, "v", runs("1"));
    c.set(2, "v", runs("2"));
    c.get(1, "v");
    c.set(3, "v", runs("3"));
    expect(c.get(2, "v")).toBeUndefined();
    expect(c.get(1, "v")).toEqual(runs("1"));
    expect(c.size).toBe(2);
  });
  it("treats a different version as a miss", () => {
    const c = new TokenCache();
    c.set(1, "a", runs("x"));
    expect(c.get(1, "b")).toBeUndefined();
    expect(c.get(1, "a")).toBeUndefined();
    expect(c.capacity).toBe(4000);
  });
});
