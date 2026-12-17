/**
 * Test helper for LogViewer: resolves when the store has finished indexing,
 * searching and filtering everything sent so far.
 *
 * ```ts
 * store.append(text)
 * await logViewerIdle(store)
 * expect(store.mirror.lineCount).toBe(3)
 * ```
 */
import type { LogStore } from "@ctrl-k/lapis-react/lib/log-store";

export function logViewerIdle(store: LogStore): Promise<void> {
  return store.whenIdle();
}
