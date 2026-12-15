import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { blockStorage, mockSystemTheme, resetHtml } from "./theme-test-utils";

import { ThemeProvider } from "@ctrl-k/lapis-react/components/theme-provider";
import {
  getThemeScript,
  ThemeScript,
  themeScript,
  type Theme,
} from "@ctrl-k/lapis-react/components/theme-script";

const KEY = "lapis-theme";

function runScript(script: string) {
  // Runs the inline script the way a browser would, as global code.
  new Function(script)();
  return document.documentElement.className;
}

afterEach(() => {
  localStorage.clear();
  resetHtml();
});

describe("getThemeScript", () => {
  it("is deterministic and defaults to lapis-theme / system", () => {
    expect(getThemeScript()).toBe(themeScript);
    expect(getThemeScript({ storageKey: KEY, defaultTheme: "system" })).toBe(themeScript);
    expect(themeScript).toMatch(/\("lapis-theme","system"\)$/);
    expect(getThemeScript({ storageKey: "app", defaultTheme: "dark" })).toMatch(/\("app","dark"\)$/);
  });

  it("can't be broken out of by the storage key", () => {
    const script = getThemeScript({ storageKey: `</script><script>alert(1)//"` });
    expect(script).not.toContain("</script>");
    expect(script).toContain('"\\u003c/script>\\u003cscript>alert(1)//\\""');
  });

  it("rejects an invalid default theme", () => {
    expect(() => getThemeScript({ defaultTheme: "blue" as Theme })).toThrow(/invalid defaultTheme/);
  });

  it("<ThemeScript> renders the same string in an inline script", () => {
    expect(renderToStaticMarkup(<ThemeScript />)).toBe(`<script>${themeScript}</script>`);
    expect(renderToStaticMarkup(<ThemeScript storageKey="app" />)).toBe(
      `<script>${getThemeScript({ storageKey: "app" })}</script>`,
    );
  });
});

describe("script and ThemeProvider agree", () => {
  const stored = [null, "light", "dark", "system", "purple", "blocked"] as const;
  const defaults: Theme[] = ["system", "light", "dark"];

  for (const value of stored) {
    for (const defaultTheme of defaults) {
      for (const dark of [false, true]) {
        it(`stored ${value}, default ${defaultTheme}, system ${dark ? "dark" : "light"}`, () => {
          const system = mockSystemTheme(dark);
          const unblock = value === "blocked" ? blockStorage() : () => {};
          if (value !== null && value !== "blocked") localStorage.setItem(KEY, value);
          try {
            const choice =
              value === "light" || value === "dark" || value === "system" ? value : defaultTheme;
            const expected = choice === "system" ? (dark ? "dark" : "light") : choice;

            // Starts from the opposite class to check the script replaces it.
            document.documentElement.className = expected === "dark" ? "light" : "dark";
            expect(runScript(getThemeScript({ defaultTheme }))).toBe(expected);

            resetHtml();
            const { unmount } = render(<ThemeProvider defaultTheme={defaultTheme} />);
            expect(document.documentElement.className).toBe(expected);
            unmount();
          } finally {
            unblock();
            system.restore();
          }
        });
      }
    }
  }

  it("keeps other classes on <html>", () => {
    const system = mockSystemTheme(true);
    document.documentElement.className = "font-sans";
    expect(runScript(themeScript)).toBe("font-sans dark");
    system.restore();
  });

  it("swallows errors when matchMedia is missing", () => {
    const matchMedia = window.matchMedia;
    // @ts-expect-error simulate an environment without matchMedia
    delete window.matchMedia;
    try {
      expect(() => runScript(themeScript)).not.toThrow();
      expect(document.documentElement.className).toBe("");
    } finally {
      window.matchMedia = matchMedia;
    }
  });
});
