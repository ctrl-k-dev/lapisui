import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";
import { auditPage, failuresOf, formatFailures } from "./lib/contrast";
import { THEMES, previewUrl } from "./manifest";

/**
 * `Bubble`'s variants style `[data-slot=bubble-content]`, a slot ChatMessage
 * replaces. These fail if a variant's surface stops reaching the bubble, or if
 * rich content on a surface stops being readable.
 */
for (const theme of THEMES) {
  test(`chat message surfaces reach the bubble (${theme})`, async ({ page }) => {
    await gotoReady(page, previewUrl({ slug: "chat-message", scenarioId: "tool-and-system" }, theme));
    const style = (variant: string) =>
      page
        .locator(`[data-slot=bubble][data-variant=${variant}] [data-slot=chat-message-content]`)
        .first()
        .evaluate((el) => {
          const s = getComputedStyle(el);
          return { bg: s.backgroundColor, border: s.borderTopColor, padding: s.paddingLeft };
        });
    const clear = "rgba(0, 0, 0, 0)";
    expect((await style("default")).bg).not.toBe(clear);
    expect((await style("outline")).border).not.toBe(clear);
    expect(await style("ghost")).toMatchObject({ bg: clear, padding: "0px" });

    await gotoReady(page, previewUrl({ slug: "chat-message", scenarioId: "rich-content" }, theme));
    expect((await style("destructive")).bg).not.toBe(clear);
    const failures = failuresOf(await auditPage(page));
    expect(failures.length, formatFailures(failures)).toBe(0);
  });
}
