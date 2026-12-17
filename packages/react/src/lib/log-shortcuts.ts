// The shortcuts table shown by the LogViewer shortcuts dialog. Kept apart
// from the keymap so the table only loads with the (lazy) dialog.
import type { LogViewerAction } from "@ctrl-k/lapis-react/lib/log-keymap";

/** One row of the shortcuts table. */
export interface LogViewerShortcut {
  action: LogViewerAction;
  label: string;
  group: "Navigation" | "Search" | "Problems" | "View" | "Selection";
}

/** The shortcuts, in display order. */
export const LOG_VIEWER_SHORTCUTS: readonly LogViewerShortcut[] = [
  { action: "lineDown", label: "Next line", group: "Navigation" },
  { action: "lineUp", label: "Previous line", group: "Navigation" },
  { action: "pageDown", label: "Page down", group: "Navigation" },
  { action: "pageUp", label: "Page up", group: "Navigation" },
  { action: "first", label: "First line", group: "Navigation" },
  { action: "last", label: "Last line", group: "Navigation" },
  { action: "cellRight", label: "Next cell (columns)", group: "Navigation" },
  { action: "cellLeft", label: "Previous cell (columns)", group: "Navigation" },
  { action: "openSearch", label: "Search", group: "Search" },
  { action: "nextMatch", label: "Next match", group: "Search" },
  { action: "prevMatch", label: "Previous match", group: "Search" },
  { action: "escape", label: "Close search or clear selection", group: "Search" },
  { action: "nextProblem", label: "Next problem", group: "Problems" },
  { action: "prevProblem", label: "Previous problem", group: "Problems" },
  { action: "nextWarning", label: "Next warning", group: "Problems" },
  { action: "prevWarning", label: "Previous warning", group: "Problems" },
  { action: "toggleFollow", label: "Follow new lines", group: "View" },
  { action: "toggleLayout", label: "Compact or inline layout", group: "View" },
  { action: "cycleWrap", label: "Wrap: off, character, word", group: "View" },
  { action: "expandLine", label: "Expand a truncated line", group: "View" },
  { action: "showShortcuts", label: "Keyboard shortcuts", group: "View" },
  { action: "extendDown", label: "Extend selection down", group: "Selection" },
  { action: "extendUp", label: "Extend selection up", group: "Selection" },
  { action: "selectAll", label: "Select all lines", group: "Selection" },
  { action: "copy", label: "Copy selected lines", group: "Selection" },
];
