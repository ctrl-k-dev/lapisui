/**
 * LogViewer keyboard map (design doc 7). One table drives the key handler
 * and the shortcuts dialog, so docs and behaviour cannot drift.
 *
 * Key strings: `"ArrowDown"`, `"Shift+ArrowUp"`, `"Mod+f"` (⌘ on Apple,
 * Ctrl elsewhere), a single printable character (`"j"`, `"G"`, `"?"`), or a
 * two-key sequence separated by a space (`"g g"`). Printable characters are
 * matched on `event.key`, so `"G"` already means Shift+g.
 */

/** Every action the keyboard can trigger. */
export type LogViewerAction =
  | "lineUp"
  | "lineDown"
  | "pageUp"
  | "pageDown"
  | "first"
  | "last"
  | "cellLeft"
  | "cellRight"
  | "openSearch"
  | "nextMatch"
  | "prevMatch"
  | "escape"
  | "nextProblem"
  | "prevProblem"
  | "nextWarning"
  | "prevWarning"
  | "toggleFollow"
  | "toggleLayout"
  | "cycleWrap"
  | "extendUp"
  | "extendDown"
  | "copy"
  | "selectAll"
  | "expandLine"
  | "showShortcuts";

/** Keys per action. `null` or `[]` turns an action off. */
export type LogViewerKeymap = Record<LogViewerAction, readonly string[]>;

/** Overrides for the default keymap. */
export type LogViewerKeymapOverrides = Partial<Record<LogViewerAction, string | readonly string[] | null>>;

/** The default keymap (design doc 7). */
export const DEFAULT_LOG_KEYMAP: LogViewerKeymap = {
  lineDown: ["ArrowDown", "j"],
  lineUp: ["ArrowUp", "k"],
  pageDown: ["PageDown", "Space"],
  pageUp: ["PageUp", "Shift+Space"],
  first: ["Home", "g g"],
  last: ["End", "G"],
  cellRight: ["ArrowRight"],
  cellLeft: ["ArrowLeft"],
  openSearch: ["Mod+f", "/"],
  nextMatch: ["n"],
  prevMatch: ["N"],
  escape: ["Escape"],
  nextProblem: ["]"],
  prevProblem: ["["],
  nextWarning: ["w"],
  prevWarning: ["W"],
  toggleFollow: ["f"],
  toggleLayout: ["c"],
  cycleWrap: ["z"],
  expandLine: ["Enter"],
  showShortcuts: ["?"],
  extendDown: ["Shift+ArrowDown"],
  extendUp: ["Shift+ArrowUp"],
  selectAll: ["Mod+a"],
  copy: ["Mod+c"],
};

/** Merges overrides into the default keymap. */
export function resolveKeymap(overrides?: LogViewerKeymapOverrides | null): LogViewerKeymap {
  if (!overrides) return DEFAULT_LOG_KEYMAP;
  const out = { ...DEFAULT_LOG_KEYMAP };
  for (const [action, keys] of Object.entries(overrides) as [LogViewerAction, string | readonly string[] | null][]) {
    out[action] = keys == null ? [] : typeof keys === "string" ? [keys] : keys;
  }
  return out;
}

/** A parsed key: modifiers plus a key name or printable character. */
interface ParsedKey {
  mod: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
  /** A single printable character: matched on `event.key`, shift ignored. */
  char: boolean;
}

const NAMED: Record<string, string> = { Space: " ", Esc: "Escape" };

function parseKey(spec: string): ParsedKey {
  const parts = spec.split("+");
  // "+" itself, or a spec ending in "++".
  let key = parts.pop() ?? "";
  if (key === "" && spec.endsWith("+")) {
    parts.pop();
    key = "+";
  }
  const mods = new Set(parts.map((p) => p.toLowerCase()));
  key = NAMED[key] ?? key;
  const char = key.length === 1 && key !== " ";
  return {
    mod: mods.has("mod"),
    ctrl: mods.has("ctrl"),
    alt: mods.has("alt"),
    shift: mods.has("shift"),
    key,
    char,
  };
}

/** The bits of a keyboard event the matcher reads. */
export interface KeyLike {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

/** Whether the platform uses ⌘ for shortcuts. */
export function isApple(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad|ipod/i.test(platform);
}

function matchOne(p: ParsedKey, e: KeyLike, apple: boolean): boolean {
  if (p.char && !p.mod && !p.ctrl && !p.alt) {
    // Character shortcuts never fire with a command modifier held.
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    return e.key === p.key;
  }
  const wantCtrl = p.ctrl || (p.mod && !apple);
  const wantMeta = p.mod && apple;
  if (e.ctrlKey !== wantCtrl || e.metaKey !== wantMeta) return false;
  if (p.alt !== e.altKey || p.shift !== e.shiftKey) return false;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return k === (p.key.length === 1 ? p.key.toLowerCase() : p.key);
}

/** Whether a key spec is a character shortcut (WCAG 2.1.4: only fires on the grid itself). */
export function isCharacterKey(spec: string): boolean {
  const first = spec.split(" ")[0] ?? "";
  const p = parseKey(first);
  return p.char && !p.mod && !p.ctrl && !p.alt;
}

/** Result of {@link createKeyMatcher}'s `match`. */
export interface KeyMatch {
  action: LogViewerAction;
  /** The spec that matched. */
  spec: string;
  /** True for printable-character shortcuts. */
  character: boolean;
}

/**
 * Builds a matcher over a keymap. It keeps the first key of a two-key
 * sequence (`"g g"`) for one second.
 */
export function createKeyMatcher(keymap: LogViewerKeymap, apple = isApple()) {
  const entries: { action: LogViewerAction; spec: string; seq: ParsedKey[] }[] = [];
  for (const [action, specs] of Object.entries(keymap) as [LogViewerAction, readonly string[]][]) {
    for (const spec of specs) entries.push({ action, spec, seq: spec.split(" ").filter(Boolean).map(parseKey) });
  }
  let pending: { key: KeyLike; at: number } | null = null;
  return {
    /** Matches an event; `null` if no action. `allowCharacters` false skips character shortcuts. */
    match(e: KeyLike, allowCharacters = true, now = Date.now()): KeyMatch | null {
      const prev = pending && now - pending.at < 1000 ? pending.key : null;
      pending = null;
      // Sequences first, so "g g" wins over a single "g".
      if (prev) {
        for (const en of entries) {
          if (en.seq.length !== 2) continue;
          const character = en.seq[0]!.char;
          if (character && !allowCharacters) continue;
          if (matchOne(en.seq[0]!, prev, apple) && matchOne(en.seq[1]!, e, apple)) {
            return { action: en.action, spec: en.spec, character };
          }
        }
      }
      for (const en of entries) {
        if (en.seq.length !== 1) continue;
        const character = en.seq[0]!.char && !en.seq[0]!.mod && !en.seq[0]!.ctrl && !en.seq[0]!.alt;
        if (character && !allowCharacters) continue;
        if (matchOne(en.seq[0]!, e, apple)) return { action: en.action, spec: en.spec, character };
      }
      for (const en of entries) {
        if (en.seq.length === 2 && (allowCharacters || !en.seq[0]!.char) && matchOne(en.seq[0]!, e, apple)) {
          pending = { key: { key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey }, at: now };
          break;
        }
      }
      return null;
    },
    /** Forgets a pending sequence key. */
    reset() {
      pending = null;
    },
  };
}

const SYMBOLS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc",
  " ": "Space",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

/**
 * Splits a key spec into display parts for `Kbd`, e.g. `"Mod+f"` →
 * `[["⌘", "F"]]`, `"g g"` → `[["G"], ["G"]]` (lowercase letters shown as typed).
 */
export function formatKey(spec: string, apple = isApple()): string[][] {
  return spec
    .split(" ")
    .filter(Boolean)
    .map((part) => {
      const p = parseKey(part);
      const out: string[] = [];
      if (p.mod) out.push(apple ? "⌘" : "Ctrl");
      if (p.ctrl) out.push(apple ? "⌃" : "Ctrl");
      if (p.alt) out.push(apple ? "⌥" : "Alt");
      if (p.shift) out.push(apple ? "⇧" : "Shift");
      const name = SYMBOLS[p.key] ?? p.key;
      out.push(p.mod || p.ctrl || p.alt ? name.toUpperCase() : name);
      return out;
    });
}

/** Plain-text label for a key spec, e.g. `"⌘F"` or `"Shift+↑"`, for tooltips and `aria-keyshortcuts`-like text. */
export function keyLabel(spec: string, apple = isApple()): string {
  return formatKey(spec, apple)
    .map((parts) => parts.join(apple ? "" : "+"))
    .join(" ");
}
