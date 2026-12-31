import { vi } from "vitest";

/** Replaces the clipboard. Call it after `userEvent.setup()`, which installs its own. */
export function stubClipboard(writeText: (text: string) => Promise<void> = () => Promise.resolve()) {
  const mock = vi.fn(writeText);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: mock } });
  return mock;
}

/** As on a plain-http origin. */
export function removeClipboard() {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
}
