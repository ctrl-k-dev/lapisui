import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { auditPage, failuresOf, formatFailures } from "./lib/contrast";
import { AXE_TAGS, VIEWPORTS, checkOverflow, checkTouchTargets, mobileContextOptions } from "./lib/mobile";
import { VISUAL } from "./manifest";

/**
 * The full-screen example apps at /examples/<slug>: render without console
 * errors at desktop and phone widths, no horizontal overflow, axe-clean in
 * both themes (axe and the contrast audit at rest, hover and focus), touch
 * targets at 375, their key interactions, and "Open in playground".
 * Screenshot tests are tagged `@visual` (see e2e/visual.spec.ts), so
 * `--grep @visual` runs them with the other baselines and `--grep-invert @visual` skips them.
 */

const EXAMPLES = ["dashboard", "settings", "assistant", "onboarding", "auth"] as const;
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

/** Collects console errors and uncaught exceptions for the page's lifetime. */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function gotoExample(page: Page, slug: string, theme: Theme = "light") {
  await page.addInitScript((value) => localStorage.setItem("lapis-theme", value), theme);
  await page.goto(`/examples/${slug}`);
  await page.locator('[data-testid="example-stage"][data-ready]').waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

/** Overflow of the document and of the example's own scroll container. */
async function expectNoHorizontalOverflow(page: Page) {
  const doc = await checkOverflow(page);
  expect(doc.overflows, `document: ${JSON.stringify(doc.offenders)}`).toBe(false);
  const stage = await page.getByTestId("example-stage").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(stage, "example stage scrolls horizontally").toBeLessThanOrEqual(1);
}

async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(
    violations.map((v) => `[${v.impact}] ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

test.describe("examples index", () => {
  test("lists every example and opens it full screen", async ({ page }) => {
    await page.goto("/examples");
    const links = page.getByTestId("examples-list").getByRole("link", { name: /Open full screen/ });
    await expect(links).toHaveCount(EXAMPLES.length);
    await links.first().click();
    await expect(page).toHaveURL(/\/examples\/dashboard$/);
    // No docs chrome: the docs sidebar nav is absent.
    await expect(page.getByRole("navigation", { name: "Documentation" })).toHaveCount(0);
    await page.getByTestId("example-back").click();
    await expect(page).toHaveURL(/\/examples$/);
  });

  test("index page is axe-clean", async ({ page }) => {
    await page.goto("/examples");
    await page.getByTestId("examples-list").waitFor();
    await expectNoAxeViolations(page);
  });
});

for (const slug of EXAMPLES) {
  test.describe(`example: ${slug}`, () => {
    test("renders at 1280 without errors or overflow", async ({ page }) => {
      const errors = collectErrors(page);
      await gotoExample(page, slug);
      await expectNoHorizontalOverflow(page);
      expect(errors).toEqual([]);
    });

    for (const theme of THEMES) {
      test(`axe (${theme})`, async ({ page }) => {
        await gotoExample(page, slug, theme);
        await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
        await expectNoAxeViolations(page);
      });

      test(`contrast (${theme})`, async ({ page }) => {
        await gotoExample(page, slug, theme);
        const failures = failuresOf(await auditPage(page));
        expect(failures.length, formatFailures(failures)).toBe(0);
      });

      test(`visual: example--${slug}--${theme}`, VISUAL, async ({ page }) => {
        await gotoExample(page, slug, theme);
        await expect(page).toHaveScreenshot(`example--${slug}--${theme}.png`);
      });
    }

    test("opens its source in the playground", async ({ page }) => {
      await gotoExample(page, slug);
      await page.getByTestId("example-open-in-playground").click();
      await expect(page).toHaveURL(/\/playground$|\/playground#/);
      await expect(page.getByTestId("playground-status")).toHaveAttribute("data-status", "ok", { timeout: 30_000 });
    });
  });
}

test.describe("examples @375", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion } = mobileContextOptions(VIEWPORTS.phone);
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion });

  for (const slug of EXAMPLES) {
    test(`${slug} renders without errors or overflow`, async ({ page }) => {
      const errors = collectErrors(page);
      await gotoExample(page, slug);
      await expectNoHorizontalOverflow(page);
      expect(errors).toEqual([]);
    });

    test(`${slug} touch targets >= 24px`, async ({ page }) => {
      await gotoExample(page, slug);
      const r = await checkTouchTargets(page);
      expect(r.fails.map((t) => `${t.name} ${t.effWidth}x${t.effHeight} (${t.reason})`)).toEqual([]);
    });
  }

  test("dashboard sidebar becomes a sheet", async ({ page }) => {
    await gotoExample(page, "dashboard");
    await page.getByRole("button", { name: "Open navigation" }).click();
    const sheet = page.getByRole("dialog", { name: "Northwind" });
    await sheet.getByRole("button", { name: "Orders" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  });

  test("assistant conversation list becomes a sheet", async ({ page }) => {
    await gotoExample(page, "assistant");
    await page.getByRole("button", { name: "Show conversations" }).click();
    await page.getByRole("dialog", { name: "Conversations" }).getByRole("button", { name: /Email to a supplier/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Email to a supplier" })).toBeVisible();
  });
});

test.describe("example interactions", () => {
  test("dashboard: tabs filter orders, empty state, selection, pagination, loading", async ({ page }) => {
    await gotoExample(page, "dashboard");
    // The charts carry hidden data tables too; the orders table is the one captioned "… orders, page N of M".
    const table = page.getByRole("table", { name: /orders, page/ });
    await expect(page.getByText("1–5 of 12 orders")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("6–10 of 12 orders")).toBeVisible();

    await page.getByRole("checkbox", { name: "Select all orders on this page" }).click();
    await expect(page.getByText("5 selected")).toBeVisible();

    await page.getByRole("tab", { name: "Processing" }).click();
    await expect(page.getByText("1–4 of 4 orders")).toBeVisible();
    await expect(table.getByText("Fulfilled")).toHaveCount(0);

    // The live region outlives the table, so the empty result is announced.
    const count = await page.locator("[aria-live=polite]", { hasText: "of 4 orders" }).elementHandle();
    await page.getByRole("tab", { name: "Refunded" }).click();
    await expect(page.getByText("No refunded orders")).toBeVisible();
    expect(await count!.evaluate((el) => el.isConnected && el.textContent)).toBe("0 refunded orders");
    await expect(table).toHaveCount(0);

    await page.getByRole("switch", { name: "Loading state" }).click();
    await expect(page.locator('[data-slot="skeleton"]').first()).toBeVisible();
  });

  test("dashboard: command search jumps to a page", async ({ page }) => {
    await gotoExample(page, "dashboard");
    await page.keyboard.press("ControlOrMeta+k");
    const dialog = page.getByRole("dialog", { name: "Search Northwind" });
    await dialog.getByRole("combobox").fill("custom");
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
  });

  test("settings: validation, toast on save, danger zone confirmation", async ({ page }) => {
    await gotoExample(page, "settings");
    const name = page.getByRole("textbox", { name: "Full name" });
    await name.fill("");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Enter your name (at least 2 characters).")).toBeVisible();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toBeFocused();

    await name.fill("Ada Lovelace");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Profile saved")).toBeVisible();

    await page.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Keep account" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("tab", { name: "Notifications" }).click();
    await expect(page.getByRole("switch", { name: "Security alerts" })).toBeDisabled();
  });

  test("assistant: send a message and get a reply", async ({ page }) => {
    await gotoExample(page, "assistant");
    const input = page.getByPlaceholder("Ask about sales, stock or customers");
    await input.fill("Which products sold best?");
    await input.press("Enter");
    const log = page.getByRole("log").or(page.getByLabel("Conversation"));
    await expect(log.getByText("Which products sold best?")).toBeVisible();
    await expect(log.getByText(/64 customers had the Linen Throw/)).toBeVisible();
    await expect(page.getByText("Response complete")).toBeAttached();
  });

  test("assistant: streaming reply can be stopped", async ({ page }) => {
    await gotoExample(page, "assistant");
    await page.getByRole("switch", { name: "Stream replies" }).click();
    await page.getByRole("button", { name: "Compare with May" }).click();
    await page.getByPlaceholder("Ask about sales, stock or customers").press("Enter");
    await page.getByRole("button", { name: "Stop generating" }).click();
    await expect(page.getByText("Response stopped")).toBeAttached();
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
  });

  test("onboarding: branching, back, validation, review and submit", async ({ page }) => {
    await gotoExample(page, "onboarding");
    const heading = (name: string) => page.getByRole("heading", { level: 3, name });
    const next = page.getByRole("button", { name: "Continue" });

    await expect(page.getByText("Step 1 of 4")).toBeVisible();
    await page.getByRole("button", { name: "Confirm Store name" }).click();
    await next.click();
    await expect(heading("What do you sell?")).toBeFocused();
    await next.click();
    await expect(page.getByText("Choose what you sell.")).toBeVisible();

    await page.getByRole("radio", { name: "Something else" }).check();
    await next.click();
    await expect(heading("Tell us what you sell")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading("What do you sell?")).toBeVisible();

    await page.getByRole("radio", { name: "Home and living" }).check();
    await next.click();
    await page.getByRole("radio", { name: "2 to 10 people" }).check();
    await next.click();
    await expect(heading("Who should we invite first?")).toBeVisible();
    await page.getByRole("textbox", { name: "Teammate's email" }).fill("jackson@northwind.shop");
    await next.click();
    await expect(heading("How would you describe your store?")).toBeVisible();
    await next.click();

    await expect(heading("Check your answers")).toBeVisible();
    await expect(page.getByText("Home and living")).toBeVisible();
    await expect(page.getByText("jackson@northwind.shop")).toBeVisible();
    await page.getByRole("button", { name: "Create workspace" }).click();
    await expect(page.getByText("Your workspace is ready")).toBeVisible();
  });

  test("auth: a wrong password submitted with Enter keeps the error and focuses it", async ({ page }) => {
    await gotoExample(page, "auth");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill("hunter2");
    await password.press("Enter");
    const summary = page.getByRole("alert").filter({ hasText: "Couldn't sign you in" });
    await expect(summary).toBeFocused();
    await expect(summary).toContainText("That email and password don't match.");
  });

  test("auth: the submit button keeps focus while submitting", async ({ page }) => {
    await gotoExample(page, "auth");
    await page.getByLabel("Password", { exact: true }).fill("correct-horse");
    await page.getByRole("button", { name: "Sign in", exact: true }).press("Enter");
    await expect(page.getByRole("button", { name: "Signing in…" })).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: "Signing in…" })).toBeAttached();
    await expect(page.getByText("Welcome back, Olivia.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeFocused();
  });

  test("auth: validation, server error, success and the other cards", async ({ page }) => {
    await gotoExample(page, "auth");
    const submit = page.getByRole("button", { name: "Sign in", exact: true });
    await submit.click();
    await expect(page.getByText("Enter your password.")).toBeVisible();

    const password = page.getByLabel("Password", { exact: true });
    await password.fill("hunter2");
    await submit.click();
    await expect(page.getByRole("alert").filter({ hasText: "Couldn't sign you in" })).toBeVisible();

    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await password.fill("correct-horse");
    await submit.click();
    await expect(page.getByText("Welcome back, Olivia.")).toBeVisible();

    await page.getByRole("button", { name: "Create an account" }).click();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Accept the terms to create an account.")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("button", { name: "Forgot your password?" }).click();
    await page.getByRole("textbox", { name: "Email" }).fill("olivia@northwind.shop");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeFocused();
  });

  test("section titles are headings", async ({ page }) => {
    const h2 = page.getByRole("heading", { level: 2 });
    await gotoExample(page, "dashboard");
    await expect(h2).toHaveText(["Revenue by channel", "Weekly active customers", "Recent orders"]);
    await gotoExample(page, "settings");
    for (const [tab, titles] of [
      ["Profile", ["Profile", "Danger zone"]],
      ["Notifications", ["Notifications"]],
      ["Billing", ["Team plan", "Invoices"]],
      ["Team", ["Team"]],
    ] as const) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(h2).toHaveText([...titles]);
    }
    await page.goto("/foundations/colors");
    await expect(page.getByRole("heading", { level: 4 })).toHaveText(["Light theme", "Dark theme"]);
  });

  test("auth: links inside a sentence are underlined", async ({ page }) => {
    await gotoExample(page, "auth");
    const link = page.getByRole("button", { name: "Create an account" }).locator("span");
    await expect(link).toHaveCSS("text-decoration-line", "underline");
  });
});
