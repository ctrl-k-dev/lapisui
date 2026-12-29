import AxeBuilder from "@axe-core/playwright";
import { expect, test, type FrameLocator, type Page } from "./fixtures";
import { AXE_TAGS, VIEWPORTS, checkOverflow, mobileContextOptions } from "./lib/mobile";

/**
 * /playground and the editable code in component playgrounds: the sandboxed
 * frame, live updates, console capture, share links and accessibility.
 */

const frame = (page: Page): FrameLocator => page.frameLocator('[data-testid="playground-iframe"]');
const editor = (page: Page) => page.getByTestId("playground-code-editor").locator(".cm-content");

async function gotoPlayground(page: Page, url = "/playground") {
  await page.goto(url);
  await expect(editor(page)).toBeVisible();
  await expect(page.getByTestId("playground-status")).toHaveAttribute("data-status", /ok|error/, { timeout: 20_000 });
}

/** Replaces the editor contents (one input event: no auto-closed brackets). */
async function setCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

async function shareUrl(page: Page) {
  const button = page.getByTestId("playground-share");
  await button.click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const url = await button.getAttribute("data-share-url");
  expect(url).toMatch(/#s=/);
  return url!;
}

async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(
    violations.map((v) => `[${v.impact}] ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test.describe("playground page", () => {
  test("renders the default template in a sandboxed frame", async ({ page }) => {
    await gotoPlayground(page);
    await expect(page.getByRole("heading", { level: 1, name: "Playground" })).toBeVisible();
    await expect(frame(page).getByRole("button", { name: "Say hello" })).toBeVisible();
    const iframe = page.getByTestId("playground-iframe");
    await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");

    // Opaque origin: no access to the parent document or to storage.
    const handle = await iframe.elementHandle();
    const contentFrame = await handle!.contentFrame();
    const probe = await contentFrame!.evaluate(() => {
      const result: Record<string, string> = { origin: self.origin };
      try {
        void window.parent.document.title;
        result.parent = "accessible";
      } catch {
        result.parent = "blocked";
      }
      try {
        void window.localStorage.length;
        result.storage = "accessible";
      } catch {
        result.storage = "blocked";
      }
      return result;
    });
    expect(probe).toEqual({ origin: "null", parent: "blocked", storage: "blocked" });
  });

  test("editing updates the preview and console output is captured", async ({ page }) => {
    await gotoPlayground(page);
    await setCode(
      page,
      [
        'import { Button } from "@ctrl-k/lapis"',
        "",
        "export default function App() {",
        '  return <Button onClick={() => console.log("clicked", { n: 1 })}>Edited live</Button>',
        "}",
      ].join("\n"),
    );
    await expect(frame(page).getByRole("button", { name: "Edited live" })).toBeVisible();
    await frame(page).getByRole("button", { name: "Edited live" }).click();
    await page.getByTestId("playground-console-toggle").click();
    const output = page.getByTestId("playground-console");
    await expect(output).toContainText('clicked {"n":1}');
    await expect(output.getByRole("list").getByRole("listitem")).toHaveCount(1);

    // Clear goes away with the entries, so focus moves to the drawer's toggle.
    await page.getByRole("button", { name: "Clear", exact: true }).press("Enter");
    await expect(output).toHaveCount(0);
    await expect(page.getByTestId("playground-console-toggle")).toBeFocused();
  });

  test("runtime errors show in the console drawer", async ({ page }) => {
    await gotoPlayground(page);
    await setCode(page, 'export default function App() {\n  throw new Error("Boom from the test")\n}');
    await expect(page.getByTestId("playground-status")).toHaveAttribute("data-status", "error");
    await expect(page.getByTestId("playground-console")).toContainText("Boom from the test");
    await expect(frame(page).getByText("Boom from the test")).toBeVisible();

    await setCode(page, 'import { Nope } from "@ctrl-k/lapis"\nexport default () => <Nope />');
    await expect(page.getByTestId("playground-console")).toContainText('"Nope" is not exported by "@ctrl-k/lapis". (line 1)');
  });

  test("share link restores the code in a new page", async ({ page, context }) => {
    await gotoPlayground(page);
    const code = 'import { Badge } from "@ctrl-k/lapis"\n\nexport default function App() {\n  return <Badge>Shared badge 42</Badge>\n}\n';
    await setCode(page, code);
    await expect(frame(page).getByText("Shared badge 42")).toBeVisible();
    await page.getByRole("button", { name: "Dark preview" }).click();
    const url = await shareUrl(page);

    const other = await context.newPage();
    await gotoPlayground(other, url);
    await expect(frame(other).getByText("Shared badge 42")).toBeVisible();
    await expect(editor(other)).toContainText("Shared badge 42");
    await expect(other.getByRole("button", { name: "Dark preview" })).toHaveAttribute("aria-pressed", "true");
    await expect(other.getByTestId("playground-shared-notice")).toBeVisible();
    expect(await frame(other).locator("html").getAttribute("class")).toContain("dark");
  });

  test("a corrupt share link shows an error and falls back", async ({ page }) => {
    await gotoPlayground(page, "/playground#s=not-a-real-payload");
    await expect(page.getByText("This link couldn't be opened")).toBeVisible();
    await expect(frame(page).getByRole("button")).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`axe: /playground (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.addInitScript((theme) => localStorage.setItem("lapis-theme", theme), scheme);
      await gotoPlayground(page);
      await expect(frame(page).getByRole("button", { name: "Say hello" })).toBeVisible();
      await page.getByTestId("playground-console-toggle").click();
      await expectNoAxeViolations(page);
    });
  }
});

test.describe("component playground code", () => {
  async function gotoDetail(page: Page, url: string) {
    await page.goto(url);
    await expect(page.getByTestId("playground")).toBeVisible();
    await expect(editor(page)).toBeVisible();
  }

  test("controls mode by default; share restores scenario and props", async ({ page, context }) => {
    await gotoDetail(page, "/components/button?scenario=with-icon");
    await expect(page.getByTestId("playground-mode")).toHaveAttribute("data-mode", "controls");
    // Controls mode renders in the page, not in a frame.
    await expect(page.getByTestId("playground-iframe")).toHaveCount(0);

    await page.getByTestId("control-children").fill("Shared label");
    await page.getByTestId("control-disabled").click();
    const preview = page.getByTestId("playground-preview");
    await expect(preview.getByRole("button", { name: "Shared label" })).toBeDisabled();
    await expect(editor(page)).toContainText("Shared label");
    await expect(editor(page)).toContainText('import { MailIcon } from "lucide-react"');
    const url = await shareUrl(page);
    expect(url).toContain("/components/button?scenario=with-icon#s=");

    const other = await context.newPage();
    await gotoDetail(other, url);
    await expect(other.getByTestId("scenario-select")).toContainText("With icon");
    await expect(other.getByTestId("playground-mode")).toHaveAttribute("data-mode", "controls");
    await expect(other.getByTestId("control-children")).toHaveValue("Shared label");
    await expect(other.getByTestId("playground-preview").getByRole("button", { name: "Shared label" })).toBeDisabled();
    // The hash is consumed so reloads and later edits don't re-apply it.
    expect(new URL(other.url()).hash).toBe("");
  });

  test("editing the code switches to custom mode; share restores the code", async ({ page, context }) => {
    await gotoDetail(page, "/components/button");
    await setCode(
      page,
      'import { Button } from "@ctrl-k/lapis"\n\nexport default function Example() {\n  return <Button variant="outline">Custom code 7</Button>\n}\n',
    );
    await expect(page.getByTestId("playground-mode")).toHaveAttribute("data-mode", "custom");
    await expect(frame(page).getByRole("button", { name: "Custom code 7" })).toBeVisible();
    await expect(page.getByTestId("control-variant")).toBeDisabled();
    const url = await shareUrl(page);

    const other = await context.newPage();
    await gotoDetail(other, url);
    await expect(other.getByTestId("playground-mode")).toHaveAttribute("data-mode", "custom");
    await expect(editor(other)).toContainText("Custom code 7");
    await expect(frame(other).getByRole("button", { name: "Custom code 7" })).toBeVisible();

    await other.getByTestId("playground-reset-to-controls").click();
    await expect(other.getByTestId("playground-mode")).toHaveAttribute("data-mode", "controls");
    await expect(other.getByTestId("playground-preview").getByRole("button", { name: "Button" })).toBeVisible();
  });

  test("a shared theme is a preview for the visit, not a change to the visitor's theme", async ({ page, browser }) => {
    await page.addInitScript(() => localStorage.setItem("lapis-theme", "dark"));
    await gotoDetail(page, "/components/button");
    const url = await shareUrl(page);

    const visitor = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
    const other = await visitor.newPage();
    await other.addInitScript(() => {
      if (!localStorage.getItem("lapis-theme")) localStorage.setItem("lapis-theme", "light");
    });
    await gotoDetail(other, url);
    await expect(other.locator("html")).toHaveClass(/\bdark\b/);
    expect(await other.evaluate(() => localStorage.getItem("lapis-theme"))).toBe("light");

    // Leaving the page ends the preview.
    await other.getByRole("navigation", { name: "Documentation" }).getByRole("link", { name: "Badge", exact: true }).click();
    await expect(other).toHaveURL(/\/components\/badge$/);
    await expect(other.locator("html")).toHaveClass(/\blight\b/);
    await visitor.close();
  });

  test("open in playground carries the code over", async ({ page }) => {
    await gotoDetail(page, "/components/badge");
    await page.getByTestId("playground-open-in-playground").click();
    await expect(page).toHaveURL(/\/playground#s=/);
    await expect(editor(page)).toContainText("export default function Example()");
    await expect(page.getByTestId("playground-status")).toHaveAttribute("data-status", "ok", { timeout: 20_000 });
  });

  test("axe: detail page in custom mode", async ({ page }) => {
    await gotoDetail(page, "/components/button");
    await setCode(page, 'import { Button } from "@ctrl-k/lapis"\nexport default () => <Button>Axe custom</Button>\n');
    await expect(frame(page).getByRole("button", { name: "Axe custom" })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe("playground mobile @375", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion } = mobileContextOptions(VIEWPORTS.phone);
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion });

  test("stacks editor and preview without horizontal overflow", async ({ page }) => {
    await gotoPlayground(page);
    await expect(page.locator('[data-layout="stacked"]')).toBeVisible();
    const editorBox = await page.getByTestId("playground-code-editor").boundingBox();
    const previewBox = await page.getByTestId("playground-preview").boundingBox();
    expect(previewBox!.y).toBeGreaterThanOrEqual(editorBox!.y + editorBox!.height - 1);
    const r = await checkOverflow(page);
    expect(r.overflows, JSON.stringify(r.offenders)).toBe(false);
  });
});
