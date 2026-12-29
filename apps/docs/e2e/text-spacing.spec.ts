import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";
import { previewUrl } from "./manifest";

/**
 * WCAG 1.4.12 Text Spacing: with the criterion's line, letter and word spacing
 * at 320px, the text of these parts must stay inside every box that clips it.
 */
// Not a phone context: there, overflowing content widens the layout viewport.
test.use({ viewport: { width: 320, height: 800 } });

const TEXT_SPACING = `
  * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; transition: none !important; }
  p { margin-bottom: 2em !important; }
`;

for (const [slug, scenarioId, slot] of [
  ["chat-panel", "default", "prompt-suggestion"],
  ["chat-panel", "empty", "prompt-suggestion"],
  ["prompt-input", "with-suggestions", "prompt-suggestion"],
  ["ai-label", "explainer", "ai-label-text"],
  ["ai-notice", "inline", "ai-label-text"],
  ["attachment", "group", "attachment-description"],
]) {
  test(`text spacing: ${slug}/${scenarioId} (${slot})`, async ({ page }) => {
    await gotoReady(page, previewUrl({ slug, scenarioId }, "light"));
    await page.addStyleTag({ content: TEXT_SPACING });
    const parts = page.locator(`[data-slot="${slot}"]`);
    expect(await parts.count()).toBeGreaterThan(0);
    const clipped = await parts.evaluateAll((elements) =>
      elements.flatMap((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        for (let box: Element | null = element; box && box !== document.body; box = box.parentElement) {
          const { overflowX, overflowY } = getComputedStyle(box);
          // Content of a scroller can be scrolled into view.
          if (/auto|scroll/.test(overflowX + overflowY)) return [];
          if (overflowX === "visible" && overflowY === "visible") continue;
          const { left, right, top, bottom } = box.getBoundingClientRect();
          if (text.left < left - 1 || text.right > right + 1 || text.top < top - 1 || text.bottom > bottom + 1) {
            return [`${element.textContent}: clipped by ${box.getAttribute("data-slot") ?? box.tagName}`];
          }
        }
        if (text.left < 0 || text.right > window.innerWidth + 1) return [`${element.textContent}: outside the page`];
        return [];
      }),
    );
    expect(clipped).toEqual([]);
  });
}
