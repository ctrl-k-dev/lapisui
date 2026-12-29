/**
 * Scaled scrolling for the LogViewer (design doc 3.5).
 *
 * Browsers cap element height (~33.5M px in Chromium and WebKit, ~17.9M px
 * in Firefox). A huge log is taller than that, so the scroll spacer is capped
 * and the real scroll offset is mapped to a virtual offset by a ratio:
 *
 *   spacer = min(total, cap)
 *   ratio  = (total - viewport) / (spacer - viewport)    // 1 below the cap
 *   virtual = real * ratio
 *
 * Rows are positioned at `item.start - virtual + real`, so they sit in the
 * real viewport. Keyboard and search jumps use the measured rows in
 * virtual units, so they stay exact at any ratio.
 */

/** Spacer height cap in px. Below every browser's element height limit. */
export const SCROLL_CAP = 15_000_000;

/** The mapping between real and virtual scroll offsets. */
export interface ScrollScale {
  /** Height of the scroll spacer in px. */
  spacer: number;
  /** Virtual px per real px (1 below the cap). */
  ratio: number;
  /** Virtual content height. */
  total: number;
  /** Viewport height. */
  viewport: number;
}

/** Computes the spacer and ratio for a virtual height and a viewport. */
export function scrollScale(total: number, viewport: number, cap = SCROLL_CAP): ScrollScale {
  const t = Math.max(0, total);
  const v = Math.max(0, viewport);
  if (t <= cap || cap <= v) return { spacer: t, ratio: 1, total: t, viewport: v };
  const ratio = (t - v) / (cap - v);
  return { spacer: cap, ratio, total: t, viewport: v };
}

/** Virtual offset for a real `scrollTop`. */
export function toVirtual(real: number, scale: ScrollScale): number {
  if (scale.ratio === 1) return real;
  return Math.min(Math.max(0, real * scale.ratio), Math.max(0, scale.total - scale.viewport));
}

/** Real `scrollTop` for a virtual offset. */
export function toReal(virtual: number, scale: ScrollScale): number {
  if (scale.ratio === 1) return virtual;
  return Math.min(Math.max(0, virtual / scale.ratio), Math.max(0, scale.spacer - scale.viewport));
}

/** Largest virtual scroll offset. */
export function maxVirtual(scale: ScrollScale): number {
  return Math.max(0, scale.total - scale.viewport);
}

/**
 * Where a row with virtual start `start` goes inside the spacer, given the
 * real and virtual offsets of the same observation.
 */
export function rowTop(start: number, virtual: number, real: number): number {
  return start - virtual + real;
}

/**
 * How long to hold `count` updates for the virtualizer (design doc 2.3):
 * every frame under 250k rows, every 100 ms under 1M, every 250 ms above.
 * `0` means "next animation frame".
 */
export function countThrottleMs(count: number): number {
  if (count < 250_000) return 0;
  if (count < 1_000_000) return 100;
  return 250;
}

/** The parts of a TanStack virtualizer that scaled scrolling uses. */
interface ScrollInstance {
  scrollElement: Element | Window | null;
  getTotalSize(): number;
  options?: { scrollMargin?: number };
}

/** The last observed scroll position. */
export interface ScrollObservation {
  /** Real `scrollTop`. */
  real: number;
  /** Virtual offset for `real`. */
  virtual: number;
}

/** Connects the physical scroll element to the virtual row coordinates. */
export interface ScaledScroller {
  observeElementOffset: (
    instance: ScrollInstance,
    cb: (offset: number, isScrolling: boolean) => void,
  ) => (() => void) | undefined;
  scrollToFn: (
    offset: number,
    options: { adjustments?: number; behavior?: ScrollBehavior },
    instance: ScrollInstance,
  ) => void;
  /** The last observation. */
  readonly observed: Readonly<ScrollObservation>;
  /**
   * Handles a scroll whose event has not arrived yet, if there is one. Call it
   * before deciding on a scroll from the current offset, or that scroll
   * overwrites what the user just did.
   */
  flush(): void;
  /** Re-reads the element and reports it to the virtualizer (after a scale change). */
  sync(): void;
  /**
   * Keeps the virtual offset after the scale changed (heights refined, rows
   * added) without a scroll event. At the real bottom it stays at the
   * virtual bottom; elsewhere the real offset moves so the same content
   * stays in view. Returns true when it wrote `scrollTop`.
   */
  reconcile(): boolean;
}

/** Options for {@link createScaledScroller}. */
export interface ScaledScrollerOptions {
  /** Viewport height in px (the virtualizer's rect). */
  viewport: () => number;
  /** Spacer cap. Default {@link SCROLL_CAP}. */
  cap?: number;
  /** When true, every programmatic scroll is instant. */
  reducedMotion?: () => boolean;
  /**
   * Called on each scroll event with the real and virtual offsets, and how far
   * the user moved the content in px: 0 when the element is where this
   * scroller put it, however late the event is.
   */
  onScroll?: (real: number, virtual: number, moved: number) => void;
}

/** Creates scaled scroll plumbing for one virtualizer. */
export function createScaledScroller(options: ScaledScrollerOptions): ScaledScroller {
  const { viewport, cap = SCROLL_CAP, reducedMotion = () => false, onScroll } = options;
  const observed: ScrollObservation = { real: 0, virtual: 0 };
  let notify: ((offset: number, isScrolling: boolean) => void) | null = null;
  let element: Element | null = null;
  let instance: ScrollInstance | null = null;

  // Where the last write left the element, until the user moves it away.
  let written: number | null = null;
  const userMoved = (el: Element, prevVirtual: number) => {
    const { real, virtual } = observed;
    if (written === null) return virtual - prevVirtual;
    // Measured from the write, so that slow scrolling adds up.
    const moved = real - written;
    if (Math.abs(moved) < 1) return 0;
    // The content got shorter, and the browser moved the element to its new end.
    const end = el.scrollHeight - el.clientHeight;
    if (written > end && Math.abs(real - end) < 1) {
      written = real;
      return 0;
    }
    written = null;
    return moved;
  };

  // The scroll margin (a sticky header) is part of the scrollable height.
  const scale = () =>
    scrollScale(instance ? instance.getTotalSize() + (instance.options?.scrollMargin ?? 0) : 0, viewport(), cap);
  const read = () => {
    const real = element ? element.scrollTop : 0;
    observed.real = real;
    observed.virtual = toVirtual(real, scale());
    return observed.virtual;
  };
  // The scale the last observation was made against.
  let last: ScrollScale | null = null;
  const remember = () => {
    last = scale();
  };
  const observe = (el: Element) => {
    const prev = observed.virtual;
    const v = read();
    remember();
    onScroll?.(observed.real, v, userMoved(el, prev));
    return v;
  };
  // A write that does not move the element fires no scroll event, but the
  // virtual target can differ from the last observation (the total grew at
  // the bottom, or the ratio changed). Report it directly.
  const settle = (virtual: number) => {
    if (!element) return;
    const s = scale();
    observed.real = element.scrollTop;
    observed.virtual = Math.min(Math.max(0, virtual), maxVirtual(s));
    last = s;
    notify?.(observed.virtual, false);
  };

  return {
    observed,
    flush() {
      if (element && notify && Math.abs(element.scrollTop - observed.real) >= 1) notify(observe(element), false);
    },
    sync() {
      if (element && notify) notify(read(), false);
      remember();
    },
    reconcile() {
      if (!element || !notify) return false;
      const s = scale();
      const prev = last;
      if (prev && prev.total === s.total && prev.viewport === s.viewport && prev.spacer === s.spacer) return false;
      if (!prev || (prev.ratio === 1 && s.ratio === 1)) {
        last = s;
        return false;
      }
      const real = element.scrollTop;
      // The element moved since the last observation: its scroll event maps it.
      if (Math.abs(real - observed.real) >= 1) return false;
      const realMax = Math.max(0, s.spacer - s.viewport);
      // At the bottom before the change (the viewport can have changed too),
      // or at the real bottom now: stay at the bottom.
      const atEnd = s.ratio !== 1 && (real >= realMax - 1 || observed.virtual >= maxVirtual(prev) - 1);
      const target = atEnd ? maxVirtual(s) : Math.min(observed.virtual, maxVirtual(s));
      const want = toReal(target, s);
      let wrote = false;
      if (Math.abs(want - real) >= 1) {
        element.scrollTop = want;
        written = element.scrollTop;
        wrote = true;
      }
      if (wrote || Math.abs(target - observed.virtual) >= 0.5) settle(target);
      else last = s;
      return wrote;
    },
    observeElementOffset(inst, cb) {
      const el = inst.scrollElement;
      if (!el || !("scrollTop" in el)) return undefined;
      instance = inst;
      element = el;
      notify = cb;
      written = null;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const handler = () => {
        const v = observe(el);
        // The virtual offset can exceed the physical scroll range. Report it
        // as settled so TanStack does not interpret it as browser overscroll.
        cb(v, last?.ratio === 1);
        clearTimeout(timer);
        timer = setTimeout(() => cb(read(), false), 150);
      };
      el.addEventListener("scroll", handler, { passive: true });
      cb(read(), false);
      remember();
      return () => {
        clearTimeout(timer);
        el.removeEventListener("scroll", handler);
        if (notify === cb) notify = null;
      };
    },
    scrollToFn(offset, { adjustments = 0, behavior }, inst) {
      const el = inst.scrollElement;
      if (!el || !("scrollTop" in el)) return;
      instance = inst;
      const s = scale();
      let target = offset + adjustments;
      // An anchor correction (rows above grew or shrank) made at the bottom
      // keeps the bottom: the correction is computed from an offset that
      // can trail the new total, and would leave the last rows below view.
      if (adjustments !== 0 && s.ratio !== 1 && last && observed.virtual >= maxVirtual(last) - 1) {
        target = maxVirtual(s);
      }
      const top = toReal(target, s);
      const smooth = behavior === "smooth" && !reducedMotion();
      // At a clamped edge (the real bottom under a ratio) the write cannot
      // move the element, so no scroll event reports the new virtual offset.
      const still = element === el && s.ratio !== 1 && Math.abs(top - el.scrollTop) < 1;
      if (typeof el.scrollTo === "function") el.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
      else el.scrollTop = top;
      // Read back: the browser clamps and rounds what was asked for. A smooth
      // scroll is still on its way.
      written = smooth ? null : el.scrollTop;
      if (still && Math.abs(el.scrollTop - observed.real) < 1) settle(target);
    },
  };
}
