// Light/dark/system theming in a real browser. Runs in Chromium and Firefox
// (the firefox project only runs this file).
//
// Most tests use theme-ssr/: a whole document rendered with react-dom/server
// and hydrated with hydrateRoot (React development build), importing the
// built package like a published consumer. The last block checks the docs
// site itself, a Vite SPA with the script in index.html.
import { test as base, expect, type Page } from "@playwright/test";

import { startThemeFixture } from "./theme-ssr/server";

const test = base.extend<object, { fixtureUrl: string }>({
  fixtureUrl: [
    async ({}, use) => {
      const fixture = await startThemeFixture();
      await use(fixture.url);
      await fixture.close();
    },
    { scope: "worker" },
  ],
});

const DARK_BG = "rgb(10, 10, 10)";
const LIGHT_BG = "rgb(255, 255, 255)";

/** Console errors and warnings, uncaught errors included. */
function collectProblems(page: Page) {
  const problems: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

async function hydrated(page: Page) {
  await expect(page.getByTestId("status")).toHaveAttribute("data-hydrated", "true");
}

function firstPaint(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __firstPaint: { className: string; background: string; colorScheme: string } }).__firstPaint,
  );
}

function storeTheme(page: Page, value: string) {
  return page.addInitScript((v) => {
    try {
      localStorage.setItem("lapis-theme", v);
    } catch {}
  }, value);
}

const switchItem = (page: Page, name: string) =>
  page.getByRole("group", { name: "Theme" }).getByRole("button", { name });

test.describe("SSR + hydration", () => {
  const cases = [
    { stored: null, scheme: "dark", theme: "system", resolved: "dark" },
    { stored: null, scheme: "light", theme: "system", resolved: "light" },
    { stored: "dark", scheme: "light", theme: "dark", resolved: "dark" },
    { stored: "light", scheme: "dark", theme: "light", resolved: "light" },
    { stored: "system", scheme: "dark", theme: "system", resolved: "dark" },
    { stored: "purple", scheme: "dark", theme: "system", resolved: "dark" },
  ] as const;

  for (const c of cases) {
    test(`stored ${c.stored ?? "nothing"}, system ${c.scheme}: right first paint, no warnings`, async ({
      page,
      fixtureUrl,
    }) => {
      const problems = collectProblems(page);
      await page.emulateMedia({ colorScheme: c.scheme });
      if (c.stored) await storeTheme(page, c.stored);
      await page.goto(fixtureUrl);

      // Recorded by an inline script in <head>, before <body> is parsed.
      const paint = await firstPaint(page);
      expect(paint.className).toBe(`font-sans ${c.resolved}`);
      expect(paint.background).toBe(c.resolved === "dark" ? DARK_BG : LIGHT_BG);
      expect(paint.colorScheme).toBe(c.resolved);

      await hydrated(page);
      const status = page.getByTestId("status");
      await expect(status).toHaveAttribute("data-theme", c.theme);
      await expect(status).toHaveAttribute("data-resolved", c.resolved);
      await expect(page.locator("html")).toHaveAttribute("class", `font-sans ${c.resolved}`);
      const label = { light: "Light", dark: "Dark", system: "System" }[c.theme];
      await expect(switchItem(page, label)).toHaveAttribute("aria-pressed", "true");
      expect(problems).toEqual([]);
    });
  }

  test("the page is dark before any module script runs", async ({ page, fixtureUrl }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/client.js", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(fixtureUrl, { waitUntil: "commit" });
    const status = page.getByTestId("status");
    await status.waitFor();
    // Server HTML only: the switch has no pressed option yet.
    await expect(status).toHaveAttribute("data-hydrated", "false");
    await expect(page.locator("[aria-pressed=true]")).toHaveCount(0);
    await expect(page.locator("html")).toHaveClass("font-sans dark");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(DARK_BG);
    release();
    await hydrated(page);
    await expect(switchItem(page, "System")).toHaveAttribute("aria-pressed", "true");
  });

  test("a messy className on ThemeHtml hydrates without warnings", async ({ page, fixtureUrl }) => {
    const problems = collectProblems(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(`${fixtureUrl}/?html=${encodeURIComponent(" a  b  a light ")}`);
    expect((await firstPaint(page)).className).toBe("a b dark");
    await hydrated(page);
    await expect(page.locator("html")).toHaveAttribute("class", "a b dark");
    await switchItem(page, "Light").click();
    await expect(page.locator("html")).toHaveAttribute("class", "a b light");
    expect(problems).toEqual([]);
  });

  test("a plain <html> logs React's hydration mismatch (why ThemeHtml exists)", async ({ page, fixtureUrl }) => {
    // Documents the React 19 behaviour the guide describes. If this starts
    // failing after a React upgrade, React stopped diffing extra attributes on
    // <html>: revisit ThemeHtml and the theming guide.
    const problems = collectProblems(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(`${fixtureUrl}/?root=html&html=`);
    await hydrated(page);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("A tree hydrated but some attributes of the server rendered HTML didn't match");
    expect(problems[0]).toContain('className="dark"');
  });

  test("follows the system setting live while the choice is system", async ({ page, fixtureUrl }) => {
    const problems = collectProblems(page);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(fixtureUrl);
    await hydrated(page);
    const html = page.locator("html");
    await expect(html).toHaveClass("font-sans light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveClass("font-sans dark");
    await expect(page.getByTestId("status")).toHaveAttribute("data-resolved", "dark");

    // An explicit choice stops following the system.
    await switchItem(page, "Light").click();
    await expect(html).toHaveClass("font-sans light");
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveClass("font-sans light");
    expect(problems).toEqual([]);
  });

  test("a stored choice survives a reload", async ({ page, fixtureUrl }) => {
    const problems = collectProblems(page);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(fixtureUrl);
    await hydrated(page);
    await switchItem(page, "Dark").click();
    await expect(page.locator("html")).toHaveClass("font-sans dark");
    expect(await page.evaluate(() => localStorage.getItem("lapis-theme"))).toBe("dark");

    await page.reload();
    expect((await firstPaint(page)).className).toBe("font-sans dark");
    await hydrated(page);
    await expect(switchItem(page, "Dark")).toHaveAttribute("aria-pressed", "true");
    expect(problems).toEqual([]);
  });

  test("syncs across tabs, including localStorage.clear()", async ({ context, fixtureUrl }) => {
    const a = await context.newPage();
    const b = await context.newPage();
    const problems = [...collectProblems(a), ...collectProblems(b)];
    await a.emulateMedia({ colorScheme: "light" });
    await b.emulateMedia({ colorScheme: "light" });
    await a.goto(fixtureUrl);
    await b.goto(fixtureUrl);
    await hydrated(a);
    await hydrated(b);

    await switchItem(a, "Dark").click();
    await expect(b.locator("html")).toHaveClass("font-sans dark");
    await expect(switchItem(b, "Dark")).toHaveAttribute("aria-pressed", "true");

    // clear() fires a storage event with key null: back to the default.
    await a.evaluate(() => localStorage.clear());
    await expect(b.locator("html")).toHaveClass("font-sans light");
    await expect(switchItem(b, "System")).toHaveAttribute("aria-pressed", "true");
    expect(problems).toEqual([]);
  });

  test("works in memory when storage access throws", async ({ page, fixtureUrl }) => {
    const problems = collectProblems(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("The operation is insecure.", "SecurityError");
        },
      });
    });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(fixtureUrl);
    const access = await page.evaluate(() => {
      try {
        return typeof window.localStorage;
      } catch (error) {
        return (error as DOMException).name;
      }
    });
    expect(access).toBe("SecurityError");
    expect((await firstPaint(page)).className).toBe("font-sans dark");
    await hydrated(page);
    await switchItem(page, "Light").click();
    await expect(page.locator("html")).toHaveClass("font-sans light");
    await expect(switchItem(page, "Light")).toHaveAttribute("aria-pressed", "true");
    expect(problems).toEqual([]);
  });
});

test.describe("docs site (Vite SPA)", () => {
  test("index.html applies the system theme before the app loads", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    // Block every external script: only the inline head script runs.
    await page.route("**/*", (route) =>
      route.request().resourceType() === "script" ? route.abort() : route.continue(),
    );
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveClass("dark");
    await expect(page.locator("#root")).toBeEmpty();
  });

  test("stored choice wins over the system setting and the app keeps it", async ({ page }) => {
    const problems = collectProblems(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await storeTheme(page, "light");
    await page.goto("/guides/theming");
    await page.locator("#root > *").first().waitFor();
    await expect(page.locator("html")).toHaveClass("light");
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass("light");
    expect(problems).toEqual([]);
  });
});
