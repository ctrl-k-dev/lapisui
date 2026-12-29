import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

/** WCAG 2.4.3 and 1.3.1 in the demos: native focus, which jsdom doesn't reproduce. */

test("async alert dialog keeps focus on the pending action", async ({ page }) => {
  await gotoReady(page, "/preview/alert-dialog/async-action");
  const trigger = page.getByRole("button", { name: "Delete branch" });
  await trigger.click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete branch" }).press("Enter");

  const pending = dialog.getByRole("button", { name: "Deleting…", exact: true });
  await expect(pending).toBeFocused();
  await expect(pending).toHaveAttribute("aria-disabled", "true");
  // Tab passes through Base UI's focus guards, which hand focus back a moment
  // later. Several presses, because the page behind took a few to reach.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    await expect(pending).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(pending).toBeVisible();

  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("removing an attachment moves focus to its neighbour, then the group", async ({ page }) => {
  await gotoReady(page, "/preview/attachment/group");
  const remove = (name: string) => page.getByRole("button", { name: `Remove ${name}` });
  await remove("call-notes.txt").press("Enter");
  await expect(remove("scan-0042.tiff")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(remove("contract-2026.pdf")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "Attachments" })).toBeFocused();
});

test("the jump button hands keyboard focus to the viewport", async ({ page }) => {
  await gotoReady(page, "/preview/message-scroller/jump");
  await page.getByRole("button", { name: "Scroll to end" }).press("Enter");
  const viewport = page.getByRole("region", { name: "Conversation" });
  await expect(viewport).toBeFocused();
  await expect.poll(() => viewport.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(10);
});

test("a mouse click on the jump button leaves focus where it was", async ({ page }) => {
  await gotoReady(page, "/preview/message-scroller/jump");
  const question = page.getByRole("button", { name: "Policy changes" });
  await question.focus();
  const jump = page.getByRole("button", { name: "Scroll to end" });
  await jump.click();
  await expect(page.locator("[data-slot=message-scroller-button]")).toHaveAttribute("data-active", "false");
  await expect(question).toBeFocused();
});

test("tooltip demos give screen readers the tooltip's information", async ({ page }) => {
  await gotoReady(page, "/preview/tooltip/default");
  await expect(page.getByRole("button", { name: "Hover me" })).toHaveAccessibleDescription("Add to library");
  await gotoReady(page, "/preview/tooltip/with-kbd");
  await expect(page.getByRole("button", { name: "Save" })).toHaveAttribute("aria-keyshortcuts", "Meta+S");
});

test("a slider is named and focused by its label's htmlFor", async ({ page }) => {
  await gotoReady(page, "/preview/slider/default");
  const thumb = page.getByRole("slider", { name: "Volume", exact: true });
  await page.getByText("Volume", { exact: true }).click();
  await expect(thumb).toBeFocused();

  await gotoReady(page, "/preview/slider/range");
  await expect(page.getByRole("group", { name: "Price range" }).first()).toBeVisible();
  await page.getByText("Price range", { exact: true }).click();
  await expect(page.getByRole("slider", { name: "Price range minimum", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider", { name: "Price range maximum", exact: true })).toBeFocused();
});

test("a disabled radio group is not a tab stop until it is enabled again", async ({ page }) => {
  await gotoReady(page, "/components/radio-group");
  const group = page.getByRole("group", { name: "Density" }).first().getByRole("radiogroup");
  const radio = (name: string) => group.getByRole("radio", { name });
  // Focus on the text before the group, so the next Tab goes into it or past it.
  const tabIntoGroup = async () => {
    await page.locator("[data-slot=field-legend]", { hasText: "Density" }).first().click();
    await page.keyboard.press("Tab");
  };
  const disabled = page.getByRole("switch", { name: "Disabled", exact: true }).first();

  await tabIntoGroup();
  await expect(radio("Comfortable")).toBeFocused();

  await disabled.click();
  await expect(group).toHaveAttribute("aria-disabled", "true");
  await expect(radio("Comfortable")).toBeDisabled();
  await tabIntoGroup();
  await expect(page.locator(":focus")).toHaveCount(1);
  await expect(group.locator(":focus")).toHaveCount(0);

  await disabled.click();
  await tabIntoGroup();
  await expect(radio("Comfortable")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(radio("Compact")).toBeFocused();
  await expect(radio("Compact")).toBeChecked();
});
