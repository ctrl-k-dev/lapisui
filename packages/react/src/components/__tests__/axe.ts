import axe from "axe-core";
import { expect } from "vitest";

/** Run axe on a container; color-contrast is unreliable in jsdom (no layout/CSS). */
export async function expectNoAxeViolations(container: Element) {
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  const summary = results.violations
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(" | ")}`)
    .join("\n");
  expect(summary).toBe("");
}
