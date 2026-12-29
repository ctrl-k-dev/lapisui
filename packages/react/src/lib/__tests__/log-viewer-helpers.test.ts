import { describe, expect, it } from "vitest";
import {
  SCROLL_CAP,
  countThrottleMs,
  createScaledScroller,
  maxVirtual,
  rowTop,
  scrollScale,
  toReal,
  toVirtual,
} from "@ctrl-k/lapis-react/lib/log-scroll";
import {
  DEFAULT_LOG_KEYMAP,
  createKeyMatcher,
  formatKey,
  isCharacterKey,
  keyLabel,
  resolveKeymap,
} from "@ctrl-k/lapis-react/lib/log-keymap";
import { LOG_VIEWER_SHORTCUTS } from "@ctrl-k/lapis-react/lib/log-shortcuts";
import { ansiOffsetMap, mapMatches, rangesFor } from "@ctrl-k/lapis-react/lib/log-paint";
import { LogHeights, outward } from "@ctrl-k/lapis-react/lib/log-heights";

describe("log-scroll", () => {
  it("is the identity below the cap", () => {
    const s = scrollScale(2_000_000, 600);
    expect(s).toEqual({ spacer: 2_000_000, ratio: 1, total: 2_000_000, viewport: 600 });
    expect(toVirtual(1234, s)).toBe(1234);
    expect(toReal(1234, s)).toBe(1234);
  });

  it("maps 5M rows of 20px onto the capped spacer", () => {
    const total = 5_000_000 * 20;
    const s = scrollScale(total, 600);
    expect(s.spacer).toBe(SCROLL_CAP);
    expect(s.ratio).toBeCloseTo((total - 600) / (SCROLL_CAP - 600), 10);
    // The ends line up exactly.
    expect(toVirtual(0, s)).toBe(0);
    expect(toVirtual(SCROLL_CAP - 600, s)).toBeCloseTo(total - 600, 3);
    expect(toReal(total - 600, s)).toBeCloseTo(SCROLL_CAP - 600, 3);
    expect(maxVirtual(s)).toBe(total - 600);
    // Round trip anywhere in between.
    for (const v of [1, 20, 123_456, 50_000_000, 99_999_000]) {
      expect(toVirtual(toReal(v, s), s)).toBeCloseTo(v, 3);
    }
    // 1px of wheel moves ~6.7px of content.
    expect(s.ratio).toBeGreaterThan(6.6);
    expect(s.ratio).toBeLessThan(6.7);
  });

  it("clamps out-of-range offsets", () => {
    const s = scrollScale(100_000_000, 600);
    expect(toVirtual(-5, s)).toBe(0);
    expect(toVirtual(SCROLL_CAP * 2, s)).toBe(100_000_000 - 600);
    expect(toReal(200_000_000, s)).toBe(SCROLL_CAP - 600);
  });

  it("positions rows in the real viewport", () => {
    const s = scrollScale(100_000_000, 600);
    const real = 7_000_000;
    const virtual = toVirtual(real, s);
    // A row starting exactly at the virtual offset sits at the real scrollTop.
    expect(rowTop(virtual, virtual, real)).toBeCloseTo(real, 6);
    expect(rowTop(virtual + 40, virtual, real)).toBeCloseTo(real + 40, 6);
  });

  it("throttles count updates by size", () => {
    expect(countThrottleMs(10)).toBe(0);
    expect(countThrottleMs(249_999)).toBe(0);
    expect(countThrottleMs(250_000)).toBe(100);
    expect(countThrottleMs(999_999)).toBe(100);
    expect(countThrottleMs(5_000_000)).toBe(250);
  });

  it("reports virtual offsets and writes real ones through a fake virtualizer", () => {
    const el = document.createElement("div");
    let top = 0;
    Object.defineProperty(el, "scrollTop", {
      get: () => top,
      set: (v: number) => {
        top = v;
      },
    });
    el.scrollTo = ((o: ScrollToOptions) => {
      top = o.top ?? top;
      el.dispatchEvent(new Event("scroll"));
    }) as typeof el.scrollTo;
    const total = 100_000_000;
    const instance = Object.freeze({ scrollElement: el, getTotalSize: () => total, options: { scrollMargin: 0 } });
    const seen: { offset: number; isScrolling: boolean }[] = [];
    const scroller = createScaledScroller({ viewport: () => 600 });
    const off = scroller.observeElementOffset(instance, (offset, isScrolling) => seen.push({ offset, isScrolling }));
    scroller.scrollToFn(50_000_000, {}, instance);
    const s = scrollScale(total, 600);
    expect(top).toBeCloseTo(50_000_000 / s.ratio, 3);
    expect(seen.at(-1)?.offset).toBeCloseTo(50_000_000, 0);
    expect(seen.at(-1)?.isScrolling).toBe(false);
    expect(scroller.observed.real).toBe(top);
    off?.();
  });
});

describe("log-scroll: who scrolled", () => {
  // Events are fired by hand, as late as a test likes.
  function setup(total = 10_000) {
    const el = document.createElement("div");
    let top = 0;
    let height = total;
    const clamp = (v: number) => Math.min(Math.max(0, v), height - 600);
    Object.defineProperties(el, {
      scrollTop: { get: () => top, set: (v: number) => void (top = clamp(v)) },
      scrollHeight: { get: () => height },
      clientHeight: { get: () => 600 },
    });
    el.scrollTo = undefined as unknown as typeof el.scrollTo;
    const instance = { scrollElement: el as Element, getTotalSize: () => height, options: { scrollMargin: 0 } };
    const moves: number[] = [];
    const scroller = createScaledScroller({ viewport: () => 600, onScroll: (_real, _virtual, moved) => moves.push(moved) });
    scroller.observeElementOffset(instance, () => {});
    const resize = (h: number) => {
      height = h;
      top = clamp(top);
    };
    const fire = () => {
      el.dispatchEvent(new Event("scroll"));
      return moves.at(-1);
    };
    return { el, scroller, moves, resize, fire, jump: (offset: number) => scroller.scrollToFn(offset, {}, instance) };
  }

  it("counts its own scroll as no movement, also when the end clamps it", () => {
    const t = setup();
    t.jump(5_000);
    expect(t.fire()).toBe(0);
    t.jump(99_999);
    expect(t.fire()).toBe(0);
  });

  it("reports a user scroll in the same event as a jump, and after it", () => {
    const t = setup();
    t.jump(5_000);
    t.el.scrollTop -= 40;
    expect(t.fire()).toBe(-40);
    t.el.scrollTop += 10;
    expect(t.fire()).toBe(10);
    // Back where the jump ended is still the user's doing.
    t.el.scrollTop = 5_000;
    expect(t.fire()).toBe(30);
  });

  it("reports a user scroll before its event when asked to", () => {
    const t = setup();
    t.jump(5_000);
    t.fire();
    t.scroller.flush();
    expect(t.moves).toEqual([0]);
    t.el.scrollTop -= 40;
    t.scroller.flush();
    expect(t.moves).toEqual([0, -40]);
    expect(t.scroller.observed.virtual).toBe(4_960);
    // The event itself then has nothing new.
    expect(t.fire()).toBe(0);
  });

  it("adds up a slow user scroll", () => {
    const t = setup();
    t.jump(5_000);
    t.el.scrollTop -= 0.6;
    expect(t.fire()).toBe(0);
    t.el.scrollTop -= 0.6;
    expect(t.fire()).toBeCloseTo(-1.2);
  });

  it("does not take the browser's clamp for the user when the content gets shorter", () => {
    const t = setup();
    t.jump(9_000);
    t.fire();
    t.resize(4_000);
    expect(t.fire()).toBe(0);
    t.el.scrollTop -= 40;
    expect(t.fire()).toBe(-40);
  });
});

describe("log-scroll: height changes under a ratio", () => {
  // A browser-like element: scrollTop is clamped to the spacer and a scroll
  // event fires only when it really moves.
  function setup(initialTotal: number) {
    const viewport = 600;
    const el = document.createElement("div");
    let top = 0;
    const write = (v: number) => {
      const next = Math.min(Math.max(0, v), SCROLL_CAP - viewport);
      if (next === top) return;
      top = next;
      el.dispatchEvent(new Event("scroll"));
    };
    Object.defineProperty(el, "scrollTop", { get: () => top, set: write });
    el.scrollTo = ((o: ScrollToOptions) => write(o.top ?? top)) as typeof el.scrollTo;
    const state = { total: initialTotal };
    const instance = { scrollElement: el as Element, getTotalSize: () => state.total, options: { scrollMargin: 0 } };
    const seen: number[] = [];
    const scroller = createScaledScroller({ viewport: () => viewport });
    scroller.observeElementOffset(instance, (v) => seen.push(v));
    return { el, state, instance, seen, scroller, viewport, top: () => top };
  }

  it("reports the new bottom when a scroll to the end cannot move the element", () => {
    const t = setup(30_000_000);
    t.scroller.scrollToFn(t.state.total - t.viewport, {}, t.instance);
    expect(t.top()).toBe(SCROLL_CAP - t.viewport);
    // Word rows near the end got taller: the bottom moved, the element cannot.
    t.state.total += 3_000;
    t.scroller.scrollToFn(t.state.total - t.viewport, {}, t.instance);
    expect(t.seen.at(-1)).toBe(t.state.total - t.viewport);
    expect(t.scroller.observed.virtual).toBe(t.state.total - t.viewport);
  });

  it("keeps the bottom at the bottom when heights refine without a scroll", () => {
    const t = setup(30_000_000);
    t.scroller.scrollToFn(t.state.total - t.viewport, {}, t.instance);
    t.state.total += 2_500;
    expect(t.scroller.reconcile()).toBe(false);
    expect(t.seen.at(-1)).toBe(t.state.total - t.viewport);
    t.state.total -= 4_000;
    t.scroller.reconcile();
    expect(t.seen.at(-1)).toBe(t.state.total - t.viewport);
  });

  it("keeps the bottom when the viewport shrinks there", () => {
    let viewport = 611;
    const el = document.createElement("div");
    let top = 0;
    const write = (v: number) => {
      const next = Math.min(Math.max(0, v), SCROLL_CAP - viewport);
      if (next === top) return;
      top = next;
      el.dispatchEvent(new Event("scroll"));
    };
    Object.defineProperty(el, "scrollTop", { get: () => top, set: write });
    const instance = { scrollElement: el as Element, getTotalSize: () => 30_000_000, options: { scrollMargin: 0 } };
    const seen: number[] = [];
    const scroller = createScaledScroller({ viewport: () => viewport });
    scroller.observeElementOffset(instance, (v) => seen.push(v));
    scroller.scrollToFn(30_000_000 - viewport, {}, instance);
    // A status bar line went away: the viewport is 5px shorter.
    viewport = 606;
    scroller.reconcile();
    expect(seen.at(-1)).toBe(30_000_000 - 606);
    expect(top).toBe(SCROLL_CAP - 606);
  });

  it("keeps the bottom through anchor corrections made there", () => {
    const t = setup(30_000_000);
    t.scroller.scrollToFn(t.state.total - t.viewport, {}, t.instance);
    // Rows above the viewport grew by 20px; TanStack corrects from its last offset,
    // which trails the new total.
    t.state.total += 20;
    t.scroller.scrollToFn(t.state.total - t.viewport - 120, { adjustments: 20 }, t.instance);
    expect(t.scroller.observed.virtual).toBeCloseTo(t.state.total - t.viewport, 0);
    expect(t.top()).toBeCloseTo(SCROLL_CAP - t.viewport, 3);
  });

  it("keeps the virtual offset in the middle when the ratio changes", () => {
    const t = setup(30_000_000);
    t.scroller.scrollToFn(12_000_000, {}, t.instance);
    const before = t.scroller.observed.virtual;
    expect(before).toBeCloseTo(12_000_000, -1);
    // Rows below the viewport got taller: same content, new real offset.
    t.state.total += 50_000;
    expect(t.scroller.reconcile()).toBe(true);
    expect(t.scroller.observed.virtual).toBeCloseTo(before, 0);
    expect(t.seen.at(-1)).toBeCloseTo(before, -1);
    // Nothing changed: nothing to do.
    expect(t.scroller.reconcile()).toBe(false);
  });
});

describe("log-keymap", () => {
  const ev = (key: string, mods: Partial<{ shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({
    key,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...mods,
  });

  it("matches character and named keys", () => {
    const m = createKeyMatcher(DEFAULT_LOG_KEYMAP, false);
    expect(m.match(ev("j"))?.action).toBe("lineDown");
    expect(m.match(ev("ArrowDown"))?.action).toBe("lineDown");
    expect(m.match(ev("G", { shiftKey: true }))?.action).toBe("last");
    expect(m.match(ev("?", { shiftKey: true }))?.action).toBe("showShortcuts");
    expect(m.match(ev("ArrowUp", { shiftKey: true }))?.action).toBe("extendUp");
    expect(m.match(ev(" "))?.action).toBe("pageDown");
    expect(m.match(ev(" ", { shiftKey: true }))?.action).toBe("pageUp");
    expect(m.match(ev("]"))?.character).toBe(true);
  });

  it("never fires character keys with a command modifier or when not allowed", () => {
    const m = createKeyMatcher(DEFAULT_LOG_KEYMAP, false);
    expect(m.match(ev("j", { ctrlKey: true }))).toBeNull();
    expect(m.match(ev("j", { altKey: true }))).toBeNull();
    expect(m.match(ev("j"), false)).toBeNull();
    expect(m.match(ev("ArrowDown"), false)?.action).toBe("lineDown");
  });

  it("maps Mod to ⌘ on Apple and Ctrl elsewhere", () => {
    const pc = createKeyMatcher(DEFAULT_LOG_KEYMAP, false);
    const mac = createKeyMatcher(DEFAULT_LOG_KEYMAP, true);
    expect(pc.match(ev("f", { ctrlKey: true }))?.action).toBe("openSearch");
    expect(pc.match(ev("f", { metaKey: true }))).toBeNull();
    expect(mac.match(ev("f", { metaKey: true }))?.action).toBe("openSearch");
    expect(mac.match(ev("c", { ctrlKey: true }))).toBeNull();
    expect(mac.match(ev("C", { metaKey: true }))?.action).toBe("copy");
  });

  it("matches two-key sequences within a second", () => {
    const m = createKeyMatcher(DEFAULT_LOG_KEYMAP, false);
    expect(m.match(ev("g"), true, 1000)).toBeNull();
    expect(m.match(ev("g"), true, 1500)?.action).toBe("first");
    expect(m.match(ev("g"), true, 3000)).toBeNull();
    expect(m.match(ev("g"), true, 5000)).toBeNull();
  });

  it("applies overrides", () => {
    const keymap = resolveKeymap({ lineDown: "x", nextProblem: null, copy: ["Mod+Shift+c"] });
    expect(keymap.lineDown).toEqual(["x"]);
    expect(keymap.nextProblem).toEqual([]);
    const m = createKeyMatcher(keymap, false);
    expect(m.match(ev("j"))).toBeNull();
    expect(m.match(ev("]"))).toBeNull();
    expect(m.match(ev("x"))?.action).toBe("lineDown");
    expect(m.match(ev("C", { ctrlKey: true, shiftKey: true }))?.action).toBe("copy");
  });

  it("formats keys for Kbd and labels", () => {
    expect(formatKey("Mod+f", true)).toEqual([["⌘", "F"]]);
    expect(formatKey("Mod+f", false)).toEqual([["Ctrl", "F"]]);
    expect(formatKey("g g", false)).toEqual([["g"], ["g"]]);
    expect(formatKey("Shift+ArrowUp", true)).toEqual([["⇧", "↑"]]);
    expect(keyLabel("Mod+f", false)).toBe("Ctrl+F");
    expect(isCharacterKey("j")).toBe(true);
    expect(isCharacterKey("g g")).toBe(true);
    expect(isCharacterKey("ArrowDown")).toBe(false);
    expect(isCharacterKey("Mod+f")).toBe(false);
  });

  it("documents every action", () => {
    const documented = new Set(LOG_VIEWER_SHORTCUTS.map((s) => s.action));
    for (const action of Object.keys(DEFAULT_LOG_KEYMAP)) expect(documented.has(action as never)).toBe(true);
  });
});

describe("log-paint", () => {
  it("maps raw offsets past ANSI escapes", () => {
    const raw = "\x1b[31mred\x1b[0m plain";
    const map = ansiOffsetMap(raw)!;
    // "red" starts after the 5-char escape.
    expect(map[5]).toBe(0);
    expect(map[8]).toBe(3);
    expect(mapMatches([5, 8, 13, 18], map, 100)).toEqual([0, 3, 4, 9]);
    expect(ansiOffsetMap("plain")).toBeNull();
    expect(mapMatches([0, 5, 3, 9], null, 4)).toEqual([0, 4, 3, 4]);
  });

  it("builds ranges across styled runs", () => {
    const root = document.createElement("span");
    root.innerHTML = "<span>ab</span>cd<b>ef</b>";
    const ranges = rangesFor(root, [1, 5, 0, 2], [0, 2]);
    expect(ranges).toHaveLength(1);
    expect(ranges[0].toString()).toBe("bcde");
  });
});

describe("log-heights", () => {
  const cols = [5, 200, 93, 94];
  const make = () => new LogHeights({ getColumns: (l) => cols[l] ?? 0, viewLine: (p) => p });

  it("computes rows per wrap mode", () => {
    const h = make();
    h.rowHeight = 20;
    h.columnsPerRow = 93;
    expect(h.size(1)).toBe(20);
    h.wrap = "char";
    expect([0, 1, 2, 3].map((l) => h.rows(l))).toEqual([1, 3, 1, 2]);
    h.wrap = "word";
    expect(h.rows(1)).toBe(3);
    expect(h.setWordRows(1, 4)).toBe(true);
    expect(h.size(1)).toBe(80);
    h.clearWordRows();
    expect(h.rows(1)).toBe(3);
  });

  it("uses exact columns for decoded lines and expands truncated ones", () => {
    const h = make();
    h.columnsPerRow = 93;
    h.wrap = "char";
    expect(h.setColumns(0, 120)).toBe(true);
    expect(h.rows(0)).toBe(2);
    expect(h.setColumns(0, 5)).toBe(true);
    expect(h.columns.has(0)).toBe(false);
    h.wrap = "off";
    expect(h.rows(1)).toBe(1);
    h.expanded.add(1);
    expect(h.rows(1)).toBe(3);
    h.evict(2);
    expect(h.expanded.size).toBe(0);
  });

  it("walks outward from the viewport", () => {
    expect([...outward(5, 2, 100)]).toEqual([5, 6, 4, 7, 3]);
    expect([...outward(0, 3, 2)]).toEqual([0, 1]);
    expect([...outward(0, 3, 0)]).toEqual([]);
  });
});
