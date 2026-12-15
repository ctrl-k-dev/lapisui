import { Activity } from "react";
import { act, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blockStorage, mockSystemTheme, resetHtml } from "./theme-test-utils";

import {
  ThemeHtml,
  themeHtmlClassName,
  ThemeProvider,
  useTheme,
  type ThemeProviderProps,
} from "@ctrl-k/lapis-react/components/theme-provider";

const KEY = "lapis-theme";
const html = document.documentElement;

let system: ReturnType<typeof mockSystemTheme>;
beforeEach(() => {
  system = mockSystemTheme(false);
});
afterEach(() => {
  system.restore();
  vi.restoreAllMocks();
  localStorage.clear();
  resetHtml();
});

function Probe() {
  const { theme, resolvedTheme, forcedTheme, setTheme } = useTheme();
  return (
    <div>
      <output data-testid="theme">{theme}</output>
      <output data-testid="resolved">{resolvedTheme}</output>
      <output data-testid="forced">{String(forcedTheme)}</output>
      <button onClick={() => setTheme("dark")}>dark</button>
      <button onClick={() => setTheme("light")}>light</button>
      <button onClick={() => setTheme("system")}>system</button>
    </div>
  );
}

function renderProvider(props: ThemeProviderProps = {}) {
  return render(
    <ThemeProvider {...props}>
      <Probe />
    </ThemeProvider>,
  );
}

const text = (id: string) => screen.getByTestId(id).textContent;

function storageEvent(key: string | null, newValue: string | null) {
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key, newValue, storageArea: localStorage }));
  });
}

describe("ThemeProvider", () => {
  it("defaults to system and resolves it with matchMedia", () => {
    system.set(true);
    renderProvider();
    expect(text("theme")).toBe("system");
    expect(text("resolved")).toBe("dark");
    expect(html.className).toBe("dark");
  });

  it("reads the stored choice", () => {
    localStorage.setItem(KEY, "light");
    system.set(true);
    renderProvider();
    expect(text("theme")).toBe("light");
    expect(html.className).toBe("light");
  });

  it("ignores an invalid stored value", () => {
    localStorage.setItem(KEY, "purple");
    renderProvider({ defaultTheme: "dark" });
    expect(text("theme")).toBe("dark");
  });

  it("honours storageKey and defaultTheme", () => {
    localStorage.setItem("app-theme", "dark");
    renderProvider({ storageKey: "app-theme", defaultTheme: "light" });
    expect(text("theme")).toBe("dark");
  });

  it("setTheme stores the choice and swaps the class, keeping others", () => {
    html.className = "font-sans";
    renderProvider();
    act(() => screen.getByText("dark").click());
    expect(localStorage.getItem(KEY)).toBe("dark");
    expect(text("theme")).toBe("dark");
    expect(html.className).toBe("font-sans dark");
    act(() => screen.getByText("light").click());
    expect(html.className).toBe("font-sans light");
  });

  it("follows the system setting live only while the choice is system", () => {
    renderProvider();
    expect(html.className).toBe("light");
    act(() => system.set(true));
    expect(text("resolved")).toBe("dark");
    expect(html.className).toBe("dark");

    act(() => screen.getByText("light").click());
    act(() => system.set(false));
    act(() => system.set(true));
    expect(html.className).toBe("light");
  });

  it("removes its listeners on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderProvider();
    expect(system.listenerCount).toBe(1);
    unmount();
    expect(system.listenerCount).toBe(0);
    expect(remove).toHaveBeenCalledWith("storage", expect.any(Function));
  });

  describe("storage events from other tabs", () => {
    it("applies a new choice", () => {
      renderProvider();
      storageEvent(KEY, "dark");
      expect(text("theme")).toBe("dark");
      expect(html.className).toBe("dark");
    });

    it("falls back to the default when the key is removed or invalid", () => {
      localStorage.setItem(KEY, "dark");
      renderProvider({ defaultTheme: "light" });
      storageEvent(KEY, null);
      expect(text("theme")).toBe("light");
      storageEvent(KEY, "dark");
      storageEvent(KEY, "purple");
      expect(text("theme")).toBe("light");
    });

    it("falls back to the default on localStorage.clear() (key null)", () => {
      localStorage.setItem(KEY, "dark");
      renderProvider();
      storageEvent(null, null);
      expect(text("theme")).toBe("system");
      expect(html.className).toBe("light");
    });

    it("ignores other keys", () => {
      renderProvider();
      storageEvent("something-else", "dark");
      expect(text("theme")).toBe("system");
    });
  });

  describe("blocked storage", () => {
    it("works in memory when every access throws", () => {
      const unblock = blockStorage();
      try {
        system.set(true);
        renderProvider();
        expect(text("theme")).toBe("system");
        expect(html.className).toBe("dark");
        act(() => screen.getByText("light").click());
        expect(text("theme")).toBe("light");
        expect(html.className).toBe("light");
        // A storage event can't be matched to localStorage: ignored.
        act(() => {
          window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: "dark" }));
        });
        expect(text("theme")).toBe("light");
      } finally {
        unblock();
      }
    });

    it("works in memory when setItem throws", () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });
      renderProvider();
      act(() => screen.getByText("dark").click());
      expect(text("theme")).toBe("dark");
      expect(html.className).toBe("dark");
    });
  });

  describe("matchMedia", () => {
    it("treats a missing matchMedia as light, without throwing", () => {
      system.restore();
      const matchMedia = window.matchMedia;
      // @ts-expect-error simulate jsdom without a matchMedia polyfill
      delete window.matchMedia;
      try {
        renderProvider();
        expect(text("resolved")).toBe("light");
        act(() => screen.getByText("dark").click());
        expect(html.className).toBe("dark");
      } finally {
        window.matchMedia = matchMedia;
        system = mockSystemTheme(false);
      }
    });

    it("falls back to addListener when addEventListener is missing", () => {
      system.restore();
      let listener: (() => void) | null = null;
      let matches = false;
      const spy = vi.spyOn(window, "matchMedia").mockImplementation(
        () =>
          ({
            get matches() {
              return matches;
            },
            addListener: (l: () => void) => (listener = l),
            removeListener: () => (listener = null),
          }) as unknown as MediaQueryList,
      );
      try {
        const { unmount } = renderProvider();
        expect(listener).not.toBeNull();
        matches = true;
        act(() => listener!());
        expect(html.className).toBe("dark");
        unmount();
        expect(listener).toBeNull();
      } finally {
        spy.mockRestore();
        system = mockSystemTheme(false);
      }
    });
  });

  describe("re-reading storage", () => {
    it("re-reads when the first listener subscribes again", () => {
      // A hidden <Activity> unsubscribes but keeps the store. Storage written
      // meanwhile (no event reached it) is picked up when it shows again.
      const tree = (mode: "visible" | "hidden") => (
        <Activity mode={mode}>
          <ThemeProvider>
            <Probe />
          </ThemeProvider>
        </Activity>
      );
      const { rerender } = render(tree("visible"));
      expect(text("theme")).toBe("system");
      rerender(tree("hidden"));
      localStorage.setItem(KEY, "dark");
      rerender(tree("visible"));
      expect(text("theme")).toBe("dark");
      expect(html.className).toBe("dark");
    });

    it("re-reads on a back/forward cache restore", () => {
      renderProvider();
      localStorage.setItem(KEY, "dark");
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
      });
      expect(text("theme")).toBe("system");
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
      expect(text("theme")).toBe("dark");
      expect(html.className).toBe("dark");
    });

    it("keeps an in-memory choice when writes fail", () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });
      renderProvider();
      act(() => screen.getByText("dark").click());
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
      expect(text("theme")).toBe("dark");
    });
  });

  it("forcedTheme overrides the choice without storing it", () => {
    localStorage.setItem(KEY, "light");
    renderProvider({ forcedTheme: "dark" });
    expect(text("theme")).toBe("light");
    expect(text("resolved")).toBe("dark");
    expect(text("forced")).toBe("dark");
    expect(html.className).toBe("dark");
    expect(localStorage.getItem(KEY)).toBe("light");
  });

  it("disableTransitionOnChange adds a no-transition style only while changing", () => {
    renderProvider({ disableTransitionOnChange: true });
    const styles = () => document.head.querySelectorAll("style").length;
    const before = styles();
    act(() => screen.getByText("dark").click());
    expect(styles()).toBe(before + 1);
  });

  it("useTheme throws outside a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/within a ThemeProvider/);
  });
});

describe("server rendering and hydration", () => {
  it("renders on the server without touching window, document or storage", () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    localStorage.setItem(KEY, "dark");
    const markup = renderToString(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    // Server snapshot: the default, "system" resolving to light.
    expect(markup).toContain('data-testid="theme">system<');
    expect(markup).toContain('data-testid="resolved">light<');
    expect(getItem).not.toHaveBeenCalled();
    expect(system.listenerCount).toBe(0);
    expect(html.className).toBe("");
  });

  it("hydrates with the server values, then switches to the stored choice", async () => {
    localStorage.setItem(KEY, "dark");
    const errors = vi.spyOn(console, "error");
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    document.body.append(container);
    // What the pre-paint script would have done.
    html.className = "dark";
    const classes: string[] = [];
    const observer = new MutationObserver(() => classes.push(html.className));
    observer.observe(html, { attributes: true });

    await act(async () => {
      hydrateRoot(
        container,
        <ThemeProvider>
          <Probe />
        </ThemeProvider>,
      );
    });
    await Promise.resolve();
    observer.disconnect();
    expect(text("theme")).toBe("dark");
    expect(text("resolved")).toBe("dark");
    // The hydration pass (server snapshot: light) never touched the class.
    expect(classes.every((c) => c === "dark")).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});

// Hydrating a whole document needs a real browser: see
// apps/docs/e2e/theme.spec.ts.
describe("ThemeHtml", () => {
  it("renders no theme class on the server", () => {
    const markup = renderToString(
      <ThemeProvider defaultTheme="dark">
        <ThemeHtml lang="en" className="font-sans">
          <body />
        </ThemeHtml>
      </ThemeProvider>,
    );
    expect(markup).toMatch(/^<html class="font-sans" lang="en">/);
  });

  it("normalises className the way classList does", () => {
    expect(themeHtmlClassName(undefined, null)).toBeUndefined();
    expect(themeHtmlClassName("  ", null)).toBeUndefined();
    expect(themeHtmlClassName("a  b  a ", "dark")).toBe("a b dark");
    expect(themeHtmlClassName("\tfont-sans\n dark light", "light")).toBe("font-sans light");
    expect(themeHtmlClassName("dark", null)).toBeUndefined();

    // Same result as the script's classList edits on the server markup.
    for (const className of ["a  b  a ", " x dark ", "light", ""]) {
      const el = document.createElement("div");
      const server = themeHtmlClassName(className, null);
      if (server) el.setAttribute("class", server);
      el.classList.remove("light");
      el.classList.add("dark");
      expect(el.getAttribute("class")).toBe(themeHtmlClassName(className, "dark"));
    }
  });
});
