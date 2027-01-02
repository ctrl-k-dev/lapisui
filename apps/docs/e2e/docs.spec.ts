import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

test("component list shows every component", async ({ page }) => {
  await gotoReady(page, "/components");
  await expect(page.getByTestId("component-list")).toBeVisible();
  expect(await page.getByTestId("component-card").count()).toBeGreaterThanOrEqual(39);
});

test("search filters cards", async ({ page }) => {
  await gotoReady(page, "/components");
  const total = await page.getByTestId("component-card").count();
  await expect(page.getByTestId("component-search")).toBeFocused();
  await page.getByTestId("component-search").fill("butt");
  const cards = page.getByTestId("component-card");
  await expect(cards.first()).toContainText(/button/i);
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(total);
  await expect(page.locator('[data-testid="component-card"][data-slug="button"]')).toBeVisible();
});

test("category toggles filter cards and sync the URL", async ({ page }) => {
  await gotoReady(page, "/components");
  const cards = page.getByTestId("component-card");
  const total = await cards.count();
  const filter = page.getByTestId("component-category-filter");
  await expect(filter).toHaveAttribute("aria-label", "Filter by category");

  const forms = filter.getByRole("button", { name: /^Forms\b/ });
  await forms.click();
  await expect(forms).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/[?&]category=Forms(&|$)/);
  await expect(page.locator('[data-testid="component-card"][data-slug="input"]')).toBeVisible();
  await expect(page.locator('[data-testid="component-card"][data-slug="button"]')).toHaveCount(0);
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(total);
  const badges = await cards.locator('[data-slot="badge"]').allTextContents();
  expect(badges).toEqual(Array(n).fill("Forms"));

  // Category and search combine, and each keeps the other in the URL.
  await page.getByTestId("component-search").fill("text");
  await expect(page).toHaveURL(/category=Forms/);
  await expect(page).toHaveURL(/q=text/);
  await expect(page.locator('[data-testid="component-card"][data-slug="textarea"]')).toBeVisible();
  await expect(cards).not.toHaveCount(n);
  await page.getByTestId("component-search").fill("");

  // Pressing the active category again clears it.
  await forms.click();
  await expect(forms).toHaveAttribute("aria-pressed", "false");
  await expect(page).not.toHaveURL(/category=/);
  await expect(cards).toHaveCount(total);

  // "All" also clears a selected category.
  await filter.getByRole("button", { name: /^AI\b/ }).click();
  await expect(page).toHaveURL(/category=AI/);
  await filter.getByRole("button", { name: /^All\b/ }).click();
  await expect(page).not.toHaveURL(/category=/);
  await expect(cards).toHaveCount(total);
});

test("empty state clears search and category", async ({ page }) => {
  await gotoReady(page, "/components?category=Actions&q=zzzz");
  await expect(page.getByTestId("component-list-empty")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).not.toHaveURL(/[?&](q|category)=/);
  await expect(page.getByTestId("component-list")).toBeVisible();
});

test("component page has tabs and a preview", async ({ page }) => {
  await gotoReady(page, "/components/button");
  await expect(page.getByRole("tablist").first()).toBeVisible();
  await expect(page.getByTestId("playground-preview")).toBeVisible();
});

test("scenario select changes the preview", async ({ page }) => {
  await gotoReady(page, "/components/button");
  const preview = page.getByTestId("playground-preview");
  const before = await preview.innerHTML();
  const select = page.getByTestId("scenario-select");
  await select.click();
  const options = page.getByRole("option");
  await expect(options.nth(1)).toBeVisible();
  await options.nth(1).click();
  await expect(async () => {
    expect(await preview.innerHTML()).not.toBe(before);
  }).toPass();
});

test("changing the scenario keeps focus on the select and resets the playground", async ({ page }) => {
  await gotoReady(page, "/components/button");
  const select = page.getByTestId("scenario-select");
  const label = page.getByTestId("control-children");
  const initial = await label.inputValue();
  await label.fill("Changed");
  await select.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/scenario=/);
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(select).toBeFocused();

  // Back to the first scenario: its controls start over.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page).not.toHaveURL(/scenario=/);
  await expect(select).toBeFocused();
  await expect(label).toHaveValue(initial);
});

test("sidebar toggle hides and shows controls", async ({ page }) => {
  await gotoReady(page, "/components/button");
  const toggle = page.getByTestId("playground-sidebar-toggle");
  const controls = page.getByTestId("playground-controls");
  await expect(controls).toBeVisible();
  await toggle.click();
  await expect(controls).toBeHidden();
  await toggle.click();
  await expect(controls).toBeVisible();
});

test("keyboard: skip link leads to main nav", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to content")).toBeFocused();
  await page.keyboard.press("Tab");
  // Next tab stops must eventually land inside the primary navigation.
  const nav = page.getByRole("navigation", { name: "Documentation" }).first();
  for (let i = 0; i < 10; i++) {
    if ((await nav.locator(":focus").count()) > 0) return;
    await page.keyboard.press("Tab");
  }
  await expect(nav.locator(":focus")).toHaveCount(1);
});

test("theme toggle switches .dark on <html>", async ({ page }) => {
  await gotoReady(page, "/");
  const html = page.locator("html");
  const wasDark = await html.evaluate((el) => el.classList.contains("dark"));
  await page.getByTestId("theme-toggle").click();
  await page.getByRole("menuitemradio", { name: wasDark ? "Light" : "Dark" }).click();
  if (wasDark) await expect(html).not.toHaveClass(/\bdark\b/);
  else await expect(html).toHaveClass(/\bdark\b/);
});

test("command menu ranks component names first", async ({ page }) => {
  await gotoReady(page, "/");
  await page.getByRole("button", { name: "Search documentation" }).click();
  const input = page.getByRole("dialog").getByRole("combobox");
  await input.fill("button");
  await expect(page.getByRole("option").first()).toContainText("Button");
  await expect(page.getByRole("option").first()).not.toContainText("Group");
  await input.fill("dialog");
  await expect(page.getByRole("option").first()).toContainText("Dialog");
});

test("command menu right-aligns every result's category", async ({ page }) => {
  await gotoReady(page, "/");
  await page.getByRole("button", { name: "Search documentation" }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("butt");
  await expect(page.getByRole("option").first()).toContainText("Button");
  const gaps = await page.getByRole("option").evaluateAll((options) =>
    options.map((option) => {
      const category = option.querySelector("span")!;
      const paddingRight = parseFloat(getComputedStyle(option).paddingRight);
      return Math.round(option.getBoundingClientRect().right - paddingRight - category.getBoundingClientRect().right);
    })
  );
  expect(gaps.length).toBeGreaterThan(1);
  // Not toEqual, for which the -0 of a rounded -0.3 is not 0.
  expect(gaps.every((gap) => gap === 0), `gaps: ${gaps}`).toBe(true);
});

test.describe("collapsible navigation", () => {
  test("header toggle hides and shows the sidebar nav", async ({ page }) => {
    await gotoReady(page, "/guides/theming");
    const toggle = page.getByTestId("nav-toggle");
    const nav = page.locator("#site-nav");
    await expect(toggle).toHaveAttribute("aria-controls", "site-nav");
    await expect(toggle).toHaveAttribute("aria-keyshortcuts", "Meta+B Control+B");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveAccessibleName("Hide navigation");
    await expect(nav).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveAccessibleName("Show navigation");
    await expect(nav).toBeHidden();
    // Collapsed nav is inert: none of its links can take focus.
    // Hidden from the accessibility tree while collapsed, so include hidden nodes.
    const link = nav.getByRole("link", { includeHidden: true }).first();
    await link.evaluate((el) => (el as HTMLElement).focus());
    await expect(link).not.toBeFocused();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(nav).toBeVisible();
  });

  test("Mod+B toggles the nav, but not while typing", async ({ page }) => {
    await gotoReady(page, "/components");
    const toggle = page.getByTestId("nav-toggle");
    await page.locator("body").click({ position: { x: 5, y: 300 } });
    await page.keyboard.press("ControlOrMeta+b");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await page.getByTestId("component-search").press("ControlOrMeta+b");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await page.getByTestId("component-search").blur();
    await page.keyboard.press("ControlOrMeta+b");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  test("Mod+B does nothing in the code editor", async ({ page }) => {
    await gotoReady(page, "/playground");
    const content = page.getByTestId("playground-code-editor").locator(".cm-content");
    await content.press("ControlOrMeta+b");
    await expect(content).toBeFocused();
    await expect(page.getByTestId("nav-toggle")).toHaveAttribute("aria-expanded", "true");
  });

  test("hiding the nav from one of its links moves focus to the toggle", async ({ page }) => {
    await gotoReady(page, "/guides/theming");
    await page.locator("#site-nav").getByRole("link").first().focus();
    await page.keyboard.press("ControlOrMeta+b");
    await expect(page.locator("#site-nav")).toBeHidden();
    await expect(page.getByTestId("nav-toggle")).toBeFocused();
  });

  for (const path of ["/", "/examples/auth"]) {
    test(`no single-character shortcuts: ${path}`, async ({ page }) => {
      await gotoReady(page, path);
      await expect(page.getByTestId("theme-toggle")).toBeVisible();
      const state = () =>
        page.evaluate(() => [document.documentElement.className, localStorage.getItem("lapis-theme"), localStorage.getItem("lapis-nav-collapsed")]);
      const before = await state();
      for (const key of ["d", "[", "b"]) {
        await page.keyboard.press(key);
        expect(await state(), key).toEqual(before);
      }
    });
  }

  test("collapsed state persists across reloads", async ({ page }) => {
    await gotoReady(page, "/");
    await page.getByTestId("nav-toggle").click();
    await expect(page.getByTestId("nav-toggle")).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => localStorage.getItem("lapis-nav-collapsed"))).toBe("true");
    await page.reload();
    await expect(page.getByTestId("nav-toggle")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#site-nav")).toBeHidden();
  });

  test("toggle is hidden below lg", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await gotoReady(page, "/");
    await expect(page.getByTestId("nav-toggle")).toBeHidden();
    await expect(page.getByTestId("mobile-nav-trigger")).toBeVisible();
  });
});

test.describe("resizable detail layout", () => {
  test("docs/playground handle resizes with the keyboard", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoReady(page, "/components/button");
    const handle = page.getByRole("separator", { name: "Resize documentation and playground" });
    await expect(handle).toBeVisible();
    await expect(handle).toHaveAttribute("aria-valuenow", /\d/);
    // The loading skeleton renders the same split view, then the loaded page
    // remounts it: wait for the real tabs so the panel isn't swapped mid-read.
    await expect(page.getByRole("tablist", { name: "Button documentation" })).toBeVisible();
    const docs = page.locator("#docs-panel");
    // evaluate() waits for an attached element; boundingBox() returns null if
    // it catches the element mid-swap.
    const docsWidth = () => docs.evaluate((el) => el.getBoundingClientRect().width);
    const start = Number(await handle.getAttribute("aria-valuenow"));
    const width = await docsWidth();

    // locator.press focuses the handle first, so a late re-render can't drop the keys.
    await handle.press("ArrowLeft");
    await expect(async () => {
      expect(Number(await handle.getAttribute("aria-valuenow"))).toBeLessThan(start);
    }).toPass();
    await expect.poll(docsWidth).toBeLessThan(width);

    await handle.press("ArrowRight");
    await handle.press("ArrowRight");
    await expect(async () => {
      expect(Number(await handle.getAttribute("aria-valuenow"))).toBeGreaterThan(start);
    }).toPass();
  });

  test("no resizable panels below xl", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await gotoReady(page, "/components/button");
    await expect(page.locator("[data-slot=resizable-handle]")).toHaveCount(0);
  });

  test("controls handle and sidebar toggle stay in sync", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/components/button");
    const toggle = page.getByTestId("playground-sidebar-toggle");
    const controls = page.getByTestId("playground-controls");
    const handle = page.getByRole("separator", { name: "Resize preview and controls" });
    await expect(controls).toBeVisible();

    // End moves the handle all the way right, collapsing the controls panel.
    await handle.focus();
    await page.keyboard.press("End");
    await expect(controls).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    // The toggle expands it again...
    await toggle.click();
    await expect(controls).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    // ...and collapsing with the toggle moves the handle to the edge.
    await toggle.click();
    await expect(controls).toBeHidden();
    await expect(handle).toHaveAttribute("aria-valuenow", "100");
  });
});

test("form demo: adding and removing rows keeps focus in the list", async ({ page }) => {
  await gotoReady(page, "/preview/form/dynamic-array");
  const email = (n: number) => page.getByRole("textbox", { name: `Email ${n}` });
  const add = page.getByRole("button", { name: "Add email" });
  await add.press("Enter");
  await expect(email(3)).toBeFocused();
  await page.getByRole("button", { name: "Remove email 3" }).press("Enter");
  await expect(email(3)).toHaveCount(0);
  await expect(email(2)).toBeFocused();
  await page.getByRole("button", { name: "Remove email 1" }).press("Enter");
  await expect(email(2)).toHaveCount(0);
  await expect(email(1)).toBeFocused();
  // The fifth email removes the add button. Don't remove one after that here:
  // Chromium 156 then collapses the list to zero height (fixed by Chrome 159).
  for (const n of [2, 3, 4, 5]) {
    await add.press("Enter");
    await expect(email(n)).toBeFocused();
  }
  await expect(add).toHaveCount(0);
});

test("prompt input demo: removing attachments keeps focus in the composer", async ({ page }) => {
  await gotoReady(page, "/preview/prompt-input/with-attachments");
  await page.getByRole("button", { name: "Remove q3-report.pdf" }).press("Enter");
  const last = page.getByRole("button", { name: "Remove dashboard.png" });
  await expect(last).toBeFocused();
  await last.press("Enter");
  await expect(page.getByRole("textbox", { name: "Message" })).toBeFocused();
});

test("a toast sent from inside a dialog shows above the scrim", async ({ page }) => {
  await page.goto("/foundations/elevation");
  await page.getByRole("button", { name: "Open dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Overlay" });
  await expect(dialog).toBeVisible();
  await dialog.getByTestId("dialog-toast").click();
  const toast = page.locator("[data-slot=toast]").filter({ hasText: "The toast layer sits above the dialog scrim." });
  await expect(toast).toBeVisible();
  // Once it has slid in, the topmost element at the toast's center belongs to
  // the toast, not the dialog backdrop.
  await expect
    .poll(async () => {
      const box = await toast.boundingBox();
      if (!box || box.y + box.height > page.viewportSize()!.height) return "entering";
      return page.evaluate(
        ({ x, y }) => (document.elementFromPoint(x, y)?.closest("[data-slot=toast]") ? "on top" : "covered"),
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      );
    })
    .toBe("on top");
  await expect(dialog).toBeVisible();
});

test.describe("text spacing (WCAG 1.4.12)", () => {
  const SPACING =
    "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-bottom: 2em !important }";
  for (const width of [768, 1024, 1280]) {
    test(`header search and icon names fit at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoReady(page, "/foundations/iconography");
      await expect(page.getByTestId("icon-grid")).toBeVisible();
      await page.addStyleTag({ content: SPACING });
      const cut = await page
        .getByTestId("icon-grid")
        .locator("span")
        .evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth && el.clientWidth > 1).map((el) => el.textContent));
      expect(cut).toEqual([]);
      const search = page.getByRole("button", { name: "Search documentation" });
      const button = (await search.boundingBox())!;
      const hint = (await search.locator("[data-slot=kbd-group]").boundingBox())!;
      expect(hint.x + hint.width).toBeLessThanOrEqual(button.x + button.width);
      const theme = (await page.getByTestId("theme-toggle").boundingBox())!;
      expect(theme.x + theme.width).toBeLessThanOrEqual(width);
    });
  }
});
