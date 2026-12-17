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
 * real viewport. Keyboard and search jumps go through the virtualizer in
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

/**
 * Scaled scroll plumbing for one virtualizer: `observeElementOffset` and
 * `scrollToFn` to pass as options, and `patch` to install on the instance
 * so its own reads of the element (max offset, overscroll checks) use
 * virtual units too.
 */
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
  /** Replaces the instance's element reads with virtual ones. Idempotent. */
  patch(instance: ScrollInstance): void;
  /** The current scale, from the instance's total size and the viewport. */
  scale(): ScrollScale;
  /** The last observation. */
  readonly observed: Readonly<ScrollObservation>;
  /** Re-reads the element and reports it to the virtualizer (after a scale change). */
  sync(): void;
}

/** Options for {@link createScaledScroller}. */
export interface ScaledScrollerOptions {
  /** Viewport height in px (the virtualizer's rect). */
  viewport: () => number;
  /** Spacer cap. Default {@link SCROLL_CAP}. */
  cap?: number;
  /** When true, every programmatic scroll is instant. */
  reducedMotion?: () => boolean;
  /** Called on each observed scroll with the real and virtual offsets. */
  onScroll?: (real: number, virtual: number) => void;
}

const patched = new WeakSet<object>();

/** Creates scaled scroll plumbing for one virtualizer. */
export function createScaledScroller(options: ScaledScrollerOptions): ScaledScroller {
  const { viewport, cap = SCROLL_CAP, reducedMotion = () => false, onScroll } = options;
  const observed: ScrollObservation = { real: 0, virtual: 0 };
  let notify: ((offset: number, isScrolling: boolean) => void) | null = null;
  let element: Element | null = null;
  let instance: ScrollInstance | null = null;

  // The scroll margin (a sticky header) is part of the scrollable height.
  const scale = () =>
    scrollScale(instance ? instance.getTotalSize() + (instance.options?.scrollMargin ?? 0) : 0, viewport(), cap);
  const read = () => {
    const real = element ? element.scrollTop : 0;
    observed.real = real;
    observed.virtual = toVirtual(real, scale());
    return observed.virtual;
  };

  return {
    observed,
    scale,
    sync() {
      if (element && notify) notify(read(), false);
    },
    observeElementOffset(inst, cb) {
      const el = inst.scrollElement;
      if (!el || !("scrollTop" in el)) return undefined;
      instance = inst;
      element = el;
      notify = cb;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const handler = () => {
        const v = read();
        onScroll?.(observed.real, v);
        cb(v, true);
        clearTimeout(timer);
        timer = setTimeout(() => cb(read(), false), 150);
      };
      el.addEventListener("scroll", handler, { passive: true });
      cb(read(), false);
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
      const top = toReal(offset + adjustments, scale());
      const smooth = behavior === "smooth" && !reducedMotion();
      if (typeof el.scrollTo === "function") el.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
      else el.scrollTop = top;
    },
    patch(inst) {
      instance = inst;
      if (patched.has(inst)) return;
      patched.add(inst);
      // TanStack reads the element directly for its max offset and for
      // overscroll checks. Under a ratio those must be virtual too.
      const v = inst as unknown as Record<string, unknown>;
      v._elementMaxScrollOffset = () => (element ? maxVirtual(scale()) : null);
      v._readElementOffset = () => (element ? toVirtual(element.scrollTop, scale()) : null);
    },
  };
}
