/**
 * WCAG contrast measurement for rendered docs previews.
 *
 * `measureContrast` runs inside the page (pass it to `page.evaluate`). It must
 * stay self-contained: no imports, no references to module scope.
 * `auditPage` drives the rest / hover / focus states from Node.
 *
 * This file only uses erasable TypeScript syntax so the standalone script
 * (`scripts/audit-contrast.mjs`) can import it with Node's type stripping.
 */
import type { Page } from "@playwright/test";

export type Kind = "text" | "placeholder" | "value" | "ui" | "focus";
export type State = "rest" | "hover" | "focus";

export type Finding = {
  kind: Kind;
  /** Short CSS-ish path to the element. */
  selector: string;
  /** Nearest `data-slot` (component part) on the element or an ancestor. */
  slot: string | null;
  text: string;
  fg: string;
  bg: string;
  ratio: number;
  required: number;
  pass: boolean;
  /** Inside a disabled control: exempt from WCAG, reported for information. */
  disabled: boolean;
  /** Set when the measurement can't be trusted (gradients, blend modes, ...). */
  uncertain: string | null;
  /** Extra detail, e.g. which focus indicator was measured. */
  note: string | null;
};

export type MeasureOptions = {
  /** Only measure inside this element (selector). Null = whole document. */
  scope: string | null;
  /** Measure the focus indicator of `document.activeElement`. */
  focusRing: boolean;
};

/** Browser-side. Returns every measurement (passing ones included). */
export function measureContrast(opts: MeasureOptions): Finding[] {
  type RGBA = [number, number, number, number];

  // ---------- color parsing ----------
  const num = (s: string, pctScale = 1): number => {
    s = s.trim();
    if (s === "none") return 0;
    if (s.endsWith("%")) return (parseFloat(s) / 100) * pctScale;
    return parseFloat(s);
  };
  const hue = (s: string): number => {
    s = s.trim();
    if (s === "none") return 0;
    if (s.endsWith("deg")) return parseFloat(s);
    if (s.endsWith("turn")) return parseFloat(s) * 360;
    if (s.endsWith("rad")) return (parseFloat(s) * 180) / Math.PI;
    return parseFloat(s);
  };
  const splitArgs = (inner: string): { parts: string[]; alpha: number } => {
    let alpha = 1;
    let body = inner;
    const slash = inner.lastIndexOf("/");
    if (slash >= 0) {
      alpha = num(inner.slice(slash + 1), 1);
      body = inner.slice(0, slash);
    }
    const parts = body.split(/[\s,]+/).filter(Boolean);
    if (slash < 0 && parts.length === 4) alpha = num(parts.pop() as string, 1);
    return { parts, alpha };
  };
  const toGamma = (c: number) =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const oklabToRgb = (L: number, a: number, b: number): [number, number, number] => {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    return [
      clamp(toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
      clamp(toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
      clamp(toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
    ];
  };
  let canvasCtx: CanvasRenderingContext2D | null = null;
  const viaCanvas = (str: string): RGBA => {
    if (!canvasCtx) {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      canvasCtx = c.getContext("2d", { willReadFrequently: true });
    }
    const ctx = canvasCtx as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = str;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  };
  const cache = new Map<string, RGBA>();
  const parse = (input: string): RGBA => {
    const str = input.trim();
    const hit = cache.get(str);
    if (hit) return hit;
    let out: RGBA;
    const m = /^([a-z-]+)\((.*)\)$/i.exec(str);
    if (str === "transparent") out = [0, 0, 0, 0];
    else if (!m) out = viaCanvas(str);
    else {
      const fn = m[1].toLowerCase();
      if (fn === "rgb" || fn === "rgba") {
        const { parts, alpha } = splitArgs(m[2]);
        out = [num(parts[0], 255) / 255, num(parts[1], 255) / 255, num(parts[2], 255) / 255, alpha];
      } else if (fn === "oklab") {
        const { parts, alpha } = splitArgs(m[2]);
        out = [...oklabToRgb(num(parts[0]), num(parts[1], 0.4), num(parts[2], 0.4)), alpha];
      } else if (fn === "oklch") {
        const { parts, alpha } = splitArgs(m[2]);
        const L = num(parts[0]), C = num(parts[1], 0.4), H = (hue(parts[2]) * Math.PI) / 180;
        out = [...oklabToRgb(L, C * Math.cos(H), C * Math.sin(H)), alpha];
      } else if (fn === "color") {
        // Without the space, which would count as a channel and make the last one alpha.
        const [, space, channels] = /^\s*(\S+)\s+(.*)$/.exec(m[2]) as RegExpExecArray;
        const { parts, alpha } = splitArgs(channels);
        if (space === "srgb") out = [clamp(num(parts[0])), clamp(num(parts[1])), clamp(num(parts[2])), alpha];
        else if (space === "srgb-linear")
          out = [clamp(toGamma(num(parts[0]))), clamp(toGamma(num(parts[1]))), clamp(toGamma(num(parts[2]))), alpha];
        else out = viaCanvas(str);
      } else out = viaCanvas(str);
    }
    if (out.some((x) => Number.isNaN(x))) out = viaCanvas(str);
    cache.set(str, out);
    return out;
  };

  // ---------- compositing ----------
  const over = (top: RGBA, under: RGBA): RGBA => {
    const a = top[3] + under[3] * (1 - top[3]);
    if (a === 0) return [0, 0, 0, 0];
    const ch = (i: number) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a;
    return [ch(0), ch(1), ch(2), a];
  };
  const mix = (a: RGBA, b: RGBA, t: number): RGBA => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    1,
  ];
  const lum = (c: RGBA) => {
    const f = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a: RGBA, b: RGBA) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const hex = (c: RGBA) =>
    "#" + c.slice(0, 3).map((x) => Math.round(clamp(x) * 255).toString(16).padStart(2, "0")).join("");

  const rootStyle = getComputedStyle(document.documentElement);
  const canvasColor: RGBA = rootStyle.colorScheme.includes("dark") ? [18 / 255, 18 / 255, 18 / 255, 1] : [1, 1, 1, 1];

  type Layer = { bg: RGBA; opacity: number; image: boolean; blend: boolean };
  const layerCache = new Map<Element, Layer>();
  const layer = (el: Element): Layer => {
    let l = layerCache.get(el);
    if (!l) {
      const cs = getComputedStyle(el);
      l = {
        bg: parse(cs.backgroundColor),
        opacity: parseFloat(cs.opacity),
        image: cs.backgroundImage !== "none",
        blend: cs.mixBlendMode !== "normal" || (cs.backdropFilter !== "none" && cs.backdropFilter !== ""),
      };
      layerCache.set(el, l);
    }
    return l;
  };
  const chainOf = (el: Element): Element[] => {
    const chain: Element[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) chain.unshift(n);
    return chain;
  };

  /**
   * Final on-screen pixel of `el`'s background (own bg included unless
   * `ownBg` is false), optionally with `paint` drawn on top (text, border, ring).
   * Ancestor `opacity` is applied as a group blend with what's behind it.
   */
  const pixel = (el: Element, paint: RGBA[] = [], ownBg = true) => {
    const chain = chainOf(el);
    const backdrops: RGBA[] = [];
    let b = canvasColor;
    let uncertain: string | null = null;
    let lastOpaque = 0;
    chain.forEach((n, i) => {
      backdrops.push(b);
      const L = layer(n);
      if (i === chain.length - 1 && !ownBg) return;
      b = over(L.bg, b);
      if (L.bg[3] >= 1) lastOpaque = i;
    });
    chain.forEach((n, i) => {
      if (i < lastOpaque) return;
      const L = layer(n);
      if (L.image && !(i === chain.length - 1 && !ownBg)) uncertain = "background-image";
      if (L.blend) uncertain = "blend-mode/backdrop-filter";
    });
    const bgNoOp = b;
    let fg = paint.reduce((acc, p) => over(p, acc), bgNoOp);
    let bg: RGBA = [...bgNoOp] as RGBA;
    for (let i = chain.length - 1; i >= 0; i--) {
      const o = layer(chain[i]).opacity;
      if (o < 1) {
        bg = mix(backdrops[i], bg, o);
        fg = mix(backdrops[i], fg, o);
      }
    }
    return { bg, fg, uncertain };
  };

  // ---------- element helpers ----------
  const describe = (el: Element): string => {
    const parts: string[] = [];
    for (let n: Element | null = el; n && parts.length < 3 && n !== document.body; n = n.parentElement) {
      let s = n.tagName.toLowerCase();
      const slot = n.getAttribute("data-slot");
      const role = n.getAttribute("role");
      if (slot) s += `[data-slot=${slot}]`;
      else if (role) s += `[role=${role}]`;
      const variant = n.getAttribute("data-variant");
      if (variant) s += `[data-variant=${variant}]`;
      parts.unshift(s);
    }
    return parts.join(" > ");
  };
  const slotOf = (el: Element) => el.closest("[data-slot]")?.getAttribute("data-slot") ?? null;
  const isDisabled = (el: Element) =>
    !!el.closest(':disabled, [aria-disabled="true"], [data-disabled]:not([data-disabled="false"])');
  const isHidden = (el: Element) => {
    if (el.closest('[aria-hidden="true"], [inert]')) return true;
    const hel = el as HTMLElement;
    if (typeof hel.checkVisibility === "function" && !hel.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      return true;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return true;
    return false;
  };
  const isLarge = (cs: CSSStyleDeclaration) => {
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    return size >= 24 || (size >= 18.66 && weight >= 700);
  };
  const stateNote = (el: Element) => {
    const attrs = ["aria-pressed", "aria-selected", "aria-checked", "aria-expanded", "data-state", "data-active", "data-checked", "data-highlighted"];
    const host = el.closest("button, a, [role], input, textarea") ?? el;
    const bits = attrs.filter((a) => host.hasAttribute(a)).map((a) => `${a}=${host.getAttribute(a) || "true"}`);
    return bits.length ? bits.join(" ") : null;
  };

  const root: Element | null = opts.scope ? document.querySelector(opts.scope) : document.body;
  const findings: Finding[] = [];
  if (!root) return findings;

  const push = (f: Omit<Finding, "pass">) => findings.push({ ...f, ratio: Math.round(f.ratio * 100) / 100, pass: f.ratio >= f.required });

  // ---------- text ----------
  const seen = new Set<Element>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const el = t.parentElement;
    if (!el || seen.has(el) || !t.textContent?.trim()) continue;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TITLE"].includes(el.tagName)) continue;
    seen.add(el);
    if (isHidden(el)) continue;
    const cs = getComputedStyle(el);
    const isSvg = el instanceof SVGElement;
    const color = parse(isSvg ? cs.fill : cs.color);
    if (color[3] === 0) continue; // e.g. bg-clip-text gradients
    const { fg, bg, uncertain } = pixel(el, [color]);
    push({
      kind: "text",
      selector: describe(el),
      slot: slotOf(el),
      text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40),
      fg: hex(fg),
      bg: hex(bg),
      ratio: ratio(fg, bg),
      required: isLarge(cs) ? 3 : 4.5,
      disabled: isDisabled(el),
      uncertain,
      note: stateNote(el),
    });
  }

  // ---------- placeholder / form values ----------
  const fields = Array.from(root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"));
  if (root instanceof HTMLInputElement || root instanceof HTMLTextAreaElement) fields.push(root);
  for (const el of fields) {
    const type = (el.getAttribute("type") ?? "text").toLowerCase();
    if (["hidden", "checkbox", "radio", "range", "color", "file", "submit", "button", "image", "reset"].includes(type)) continue;
    if (isHidden(el)) continue;
    const cs = getComputedStyle(el);
    const usePlaceholder = !el.value && !!el.placeholder;
    if (!el.value && !el.placeholder) continue;
    const color = parse(usePlaceholder ? getComputedStyle(el, "::placeholder").color : cs.color);
    const { fg, bg, uncertain } = pixel(el, [color]);
    push({
      kind: usePlaceholder ? "placeholder" : "value",
      selector: describe(el),
      slot: slotOf(el),
      text: (usePlaceholder ? el.placeholder : el.value).slice(0, 40),
      fg: hex(fg),
      bg: hex(bg),
      ratio: ratio(fg, bg),
      required: isLarge(cs) ? 3 : 4.5,
      disabled: isDisabled(el),
      uncertain,
      note: null,
    });
  }

  // ---------- non-text UI boundaries (1.4.11) ----------
  const UI_SELECTOR =
    'input:not([type=hidden]):not([type=range]), textarea, select, [role=combobox], [role=checkbox], [role=radio], [role=switch], [data-slot=slider-thumb]';
  const controls = Array.from(root.querySelectorAll(UI_SELECTOR));
  if (root.matches(UI_SELECTOR)) controls.push(root);
  for (const el of controls) {
    if (isHidden(el)) continue;
    // A combobox that is just a text input inside an input-group: the group draws the border.
    const cs = getComputedStyle(el);
    const parent = el.parentElement;
    if (!parent) continue;
    const outer = pixel(parent).bg;
    const fill = pixel(el).bg;
    const candidates: { c: number; fg: RGBA; what: string }[] = [{ c: ratio(fill, outer), fg: fill, what: "fill" }];
    const bw = parseFloat(cs.borderTopWidth);
    const bc = parse(cs.borderTopColor);
    if (bw > 0 && bc[3] > 0 && cs.borderTopStyle !== "none") {
      const border = pixel(el, [bc], cs.backgroundClip === "border-box").fg;
      candidates.push({ c: ratio(border, outer), fg: border, what: "border" });
    }
    // Unstyled text inputs nested in a bordered wrapper (InputGroup, combobox chips, ...):
    // the nearest bordered ancestor (max 3 levels) draws the boundary.
    if ((el.tagName === "INPUT" || el.tagName === "TEXTAREA") && Math.max(...candidates.map((c) => c.c)) < 3) {
      let n: Element | null = el.parentElement;
      for (let depth = 0; n && n.parentElement && depth < 3; depth++, n = n.parentElement) {
        const gcs = getComputedStyle(n);
        const gbc = parse(gcs.borderTopColor);
        if (parseFloat(gcs.borderTopWidth) > 0 && gbc[3] > 0 && gcs.borderTopStyle !== "none") {
          const gOuter = pixel(n.parentElement).bg;
          const gBorder = pixel(n, [gbc], gcs.backgroundClip === "border-box").fg;
          const gFill = pixel(n).bg;
          candidates.push({ c: ratio(gBorder, gOuter), fg: gBorder, what: `wrapper border (${n.getAttribute("data-slot") ?? n.tagName.toLowerCase()})` });
          candidates.push({ c: ratio(gFill, gOuter), fg: gFill, what: `wrapper fill (${n.getAttribute("data-slot") ?? n.tagName.toLowerCase()})` });
          break;
        }
      }
    }
    const best = candidates.reduce((a, b) => (b.c > a.c ? b : a));
    push({
      kind: "ui",
      selector: describe(el),
      slot: slotOf(el),
      text: (el.getAttribute("aria-label") ?? (el as HTMLInputElement).placeholder ?? el.textContent ?? "").trim().slice(0, 40),
      fg: hex(best.fg),
      bg: hex(outer),
      ratio: best.c,
      required: 3,
      disabled: isDisabled(el),
      uncertain: null,
      note: `${best.what}${stateNote(el) ? ` ${stateNote(el)}` : ""}`,
    });
  }

  // ---------- state cues (1.4.11, 2.4.7): pressed toggles, highlighted options ----------
  // What sets a pressed toggle, or the option the arrow keys are on, apart from
  // the same element without that state: its fill against the surface, or a line
  // (outline, inset ring) that stands out from both the surface and the fill.
  // A line drawn over a border must also stand out from the resting border.
  const PRESSED = ["toggle", "toggle-group-item"].map((s) => `[data-slot=${s}][aria-pressed=true]`).join(", ");
  const HIGHLIGHTED =
    "[role=option][data-highlighted], [data-slot=command-item][data-selected=true], [role^=menuitem][data-highlighted]:focus";
  for (const el of Array.from(root.querySelectorAll(`${PRESSED}, ${HIGHLIGHTED}`))) {
    const parent = el.parentElement;
    if (isHidden(el) || !parent) continue;
    const cs = getComputedStyle(el);
    const pressed = el.matches(PRESSED);
    const outer = pixel(parent).bg;
    const { bg: fill, uncertain } = pixel(el);
    const candidates: { c: number; fg: RGBA; what: string }[] = [{ c: ratio(fill, outer), fg: fill, what: "fill" }];
    const line = (color: string, what: string) => {
      const lc = parse(color);
      if (lc[3] === 0) return;
      const { fg } = pixel(el, [lc]);
      const against = [ratio(fg, outer), ratio(fg, fill)];
      const bc = parse(cs.borderTopColor);
      if (parseFloat(cs.borderTopWidth) > 0 && bc[3] > 0) against.push(ratio(fg, pixel(el, [bc]).fg));
      candidates.push({ c: Math.min(...against), fg, what });
    };
    if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) line(cs.outlineColor, `outline ${cs.outlineWidth}`);
    for (const m of cs.boxShadow.matchAll(/([a-z-]+\([^)]*\)) 0px 0px 0px ([\d.]+)px inset/g))
      if (parseFloat(m[2]) > 0) line(m[1], `inset ring ${m[2]}px`);
    const best = candidates.reduce((a, b) => (b.c > a.c ? b : a));
    push({
      kind: "ui",
      selector: describe(el),
      slot: slotOf(el),
      text: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40),
      fg: hex(best.fg),
      bg: hex(outer),
      ratio: best.c,
      required: 3,
      disabled: isDisabled(el),
      uncertain,
      note: `${pressed ? "pressed" : "highlighted"}: ${best.what}`,
    });
  }

  // ---------- resize handles (1.4.11): the line is all there is to see ----------
  for (const el of Array.from(root.querySelectorAll("[data-slot=resizable-handle]"))) {
    if (!el.parentElement) continue;
    const { bg: fill, uncertain } = pixel(el);
    const outer = pixel(el.parentElement).bg;
    push({
      kind: "ui",
      selector: describe(el),
      slot: slotOf(el),
      text: el.getAttribute("aria-label") ?? "",
      fg: hex(fill),
      bg: hex(outer),
      ratio: ratio(fill, outer),
      required: 3,
      disabled: isDisabled(el),
      uncertain,
      note: "line",
    });
  }

  // ---------- data graphics (1.4.11): meter and progress fills ----------
  // A fill, or the stripes of a striped segment (drawn in `color`, over the
  // track), must reach 3:1 against the track and against the surface around it.
  // An indeterminate progress bar pulses, so it has no single color to measure.
  const FILL =
    "[data-slot=meter-indicator], [data-slot=meter-segment], [data-slot=progress-indicator]:not([data-indeterminate])";
  for (const el of Array.from(root.querySelectorAll(FILL))) {
    if (isHidden(el)) continue;
    const track = el.parentElement;
    if (!track) continue;
    const cs = getComputedStyle(el);
    const striped = cs.backgroundImage !== "none";
    const mark = parse(striped ? cs.color : cs.backgroundColor);
    const onTrack = pixel(track, [mark]);
    const trackBg = pixel(track).bg;
    const surface = track.parentElement ? pixel(track.parentElement).bg : canvasColor;
    const vsTrack = ratio(onTrack.fg, trackBg);
    const vsSurface = ratio(onTrack.fg, surface);
    const worst = vsTrack <= vsSurface ? { c: vsTrack, bg: trackBg, what: "track" } : { c: vsSurface, bg: surface, what: "surface" };
    push({
      kind: "ui",
      selector: describe(el),
      slot: slotOf(el),
      text: (el.closest("[role=meter], [role=progressbar]")?.getAttribute("aria-valuetext") ?? "").slice(0, 40),
      fg: hex(onTrack.fg),
      bg: hex(worst.bg),
      ratio: worst.c,
      required: 3,
      disabled: isDisabled(el),
      uncertain: onTrack.uncertain,
      note: `${striped ? "stripes" : "fill"} vs ${worst.what} (track ${vsTrack.toFixed(2)}, surface ${vsSurface.toFixed(2)})`,
    });
  }

  // ---------- focus indicator ----------
  // Indicators are searched on the focused element and up to 4 ancestors (InputGroup,
  // slider thumb, linked card, ...). Only properties that differ from the unfocused snapshot taken by
  // `snapshotFocusStyles` count, so a permanent border is not mistaken for a focus ring.
  if (opts.focusRing) {
    const focused = document.activeElement;
    const restSnap = (window as unknown as { __contrastRest?: Map<Element, Record<string, string>> }).__contrastRest;
    const visuallyHidden = (el: Element) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return r.width <= 1 || r.height <= 1 || cs.clipPath === "inset(50%)" || /rect\(0(px)?,? 0(px)?/.test(cs.clip) || parseFloat(cs.opacity) === 0;
    };
    if (focused && focused !== document.body && !focused.closest('[aria-hidden="true"], [inert]')) {
      const candidates: { c: number; fg: RGBA; what: string }[] = [];
      let hostOuter: RGBA | null = null;
      let n: Element | null = focused;
      for (let depth = 0; n && n !== document.body && depth < 5; depth++, n = n.parentElement) {
        if (visuallyHidden(n)) continue;
        const cs = getComputedStyle(n);
        const parent = n.parentElement ?? n;
        const outer = pixel(parent).bg;
        if (!hostOuter) hostOuter = outer;
        const fill = pixel(n).bg;
        const before = restSnap?.get(n);
        const changed = (prop: string, now: string) => !before || before[prop] !== now;
        const tag = depth === 0 ? "" : ` on ${n.getAttribute("data-slot") ?? n.tagName.toLowerCase()}`;
        // box-shadow rings: "color 0px 0px 0px 3px, ..."
        if (changed("boxShadow", cs.boxShadow) && cs.boxShadow !== "none") {
          const shadows: string[] = [];
          let level = 0, cur = "";
          for (const ch of cs.boxShadow) {
            if (ch === "(") level++;
            if (ch === ")") level--;
            if (ch === "," && level === 0) { shadows.push(cur); cur = ""; } else cur += ch;
          }
          if (cur.trim()) shadows.push(cur);
          for (const s of shadows) {
            const inset = /\binset\b/.test(s);
            const colorMatch = /([a-z-]+\([^)]*\)|#[0-9a-f]+|transparent)/i.exec(s);
            const lengths = (s.replace(colorMatch?.[0] ?? "", "").match(/-?[\d.]+px/g) ?? []).map(parseFloat);
            const [, , blur = 0, spread = 0] = lengths;
            if (!colorMatch || spread <= 0 || blur > 0) continue;
            const rc = parse(colorMatch[0]);
            if (rc[3] === 0) continue;
            // An inset ring is painted on the element itself, not around it.
            const ring = pixel(inset ? n : parent, [rc]).fg;
            candidates.push({ c: ratio(ring, inset ? fill : outer), fg: ring, what: `ring ${spread}px${inset ? " inset" : ""}${tag}` });
          }
        }
        const outlineNow = `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`;
        if (changed("outline", outlineNow) && cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) {
          const oc = parse(cs.outlineColor);
          if (oc[3] > 0) {
            const o = pixel(parent, [oc]).fg;
            candidates.push({ c: Math.max(ratio(o, outer), ratio(o, fill)), fg: o, what: `outline ${cs.outlineWidth}${tag}` });
          }
        }
        const bc = parse(cs.borderTopColor);
        if (changed("border", cs.borderTopColor) && parseFloat(cs.borderTopWidth) > 0 && bc[3] > 0) {
          const border = pixel(n, [bc], cs.backgroundClip === "border-box").fg;
          candidates.push({ c: ratio(border, outer), fg: border, what: `border${tag}` });
        }
        if (candidates.length) break;
      }
      const best = candidates.length ? candidates.reduce((a, b) => (b.c > a.c ? b : a)) : null;
      const rings = candidates.filter((c) => c.what.startsWith("ring"));
      const ringBest = rings.length ? rings.reduce((a, b) => (b.c > a.c ? b : a)) : null;
      push({
        kind: "focus",
        selector: describe(focused),
        slot: slotOf(focused),
        text: (focused.getAttribute("aria-label") ?? focused.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40),
        fg: best ? hex(best.fg) : "none",
        bg: hex(hostOuter ?? canvasColor),
        ratio: best ? best.c : 1,
        required: 3,
        disabled: isDisabled(focused),
        uncertain: focused.matches(":focus-visible") ? null : "no :focus-visible",
        note:
          (best ? `best=${best.what}` : "no visible focus indicator") +
          (ringBest && ringBest !== best ? `; ring alone=${ringBest.c.toFixed(2)} (${hex(ringBest.fg)})` : ""),
      });
    }
  }

  return findings;
}

/**
 * Browser-side. Records unfocused box-shadow / outline / border of `selector`, its
 * descendants and 5 ancestors so `measureContrast` can tell what focus changed.
 */
export function snapshotFocusStyles(selector: string): void {
  const target = document.querySelector(selector);
  const snap = new Map<Element, Record<string, string>>();
  if (target) {
    const els: Element[] = [target, ...Array.from(target.querySelectorAll("*"))];
    for (let n = target.parentElement, d = 0; n && d < 5; n = n.parentElement, d++) els.push(n);
    for (const el of els) {
      const cs = getComputedStyle(el);
      snap.set(el, {
        boxShadow: cs.boxShadow,
        outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
        border: cs.borderTopColor,
      });
    }
  }
  (window as unknown as { __contrastRest?: Map<Element, Record<string, string>> }).__contrastRest = snap;
}

// ---------------------------------------------------------------------------
// Node-side driver
// ---------------------------------------------------------------------------

export type StateFinding = Finding & { state: State; target: string | null };

export const INTERACTIVE =
  'button, a[href], [role=button], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=switch], [role=checkbox], [role=radio], input:not([type=hidden]), textarea, [role=combobox], [role=slider], [role=tabpanel][tabindex="0"]';

export const NO_MOTION_CSS =
  "*, *::before, *::after { transition-duration: 0s !important; transition-delay: 0s !important; animation-duration: 0s !important; animation-delay: 0s !important; caret-color: transparent !important; }";

const keyOf = (f: Finding) => `${f.kind}|${f.selector}|${f.text}|${f.fg}|${f.bg}`;

/**
 * Measure a loaded page at rest, then per interactive element on hover and on
 * focus. Hover/focus results only include measurements that differ from rest.
 */
export async function auditPage(
  page: Page,
  { maxInteractive = 40, states = ["rest", "hover", "focus"] as State[] } = {},
): Promise<StateFinding[]> {
  await page.addStyleTag({ content: NO_MOTION_CSS });
  await page.mouse.move(0, 0);
  const rest = await page.evaluate(measureContrast, { scope: null, focusRing: false });
  const restKeys = new Set(rest.map(keyOf));
  const out: StateFinding[] = rest.map((f) => ({ ...f, state: "rest" as State, target: null }));
  if (!states.includes("hover") && !states.includes("focus")) return out;

  const targets: string[] = await page.evaluate(
    ({ selector, max }) => {
      const els = Array.from(document.querySelectorAll(selector)).filter((el) => {
        if (el.closest('[aria-hidden="true"], [inert], :disabled, [aria-disabled="true"]')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && (el as HTMLElement).checkVisibility?.({ visibilityProperty: true }) !== false;
      });
      return els.slice(0, max).map((el, i) => {
        el.setAttribute("data-contrast-idx", String(i));
        const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
        return `${el.tagName.toLowerCase()}${el.getAttribute("data-slot") ? `[data-slot=${el.getAttribute("data-slot")}]` : ""} "${label}"`;
      });
    },
    { selector: INTERACTIVE, max: maxInteractive },
  );

  for (let i = 0; i < targets.length; i++) {
    const sel = `[data-contrast-idx="${i}"]`;
    const loc = page.locator(sel);
    if ((await loc.count()) === 0) continue; // unmounted by an earlier interaction
    if (states.includes("hover")) {
      try {
        await loc.hover({ force: true, timeout: 2000 });
        const found = await page.evaluate(measureContrast, { scope: null, focusRing: false });
        for (const f of found) if (!restKeys.has(keyOf(f))) out.push({ ...f, state: "hover", target: targets[i] });
      } catch {
        /* element detached or not hoverable */
      }
      await page.mouse.move(0, 0);
    }
    if (states.includes("focus")) {
      try {
        await page.evaluate(snapshotFocusStyles, sel);
        await loc.focus({ timeout: 2000 });
        const found = await page.evaluate(measureContrast, { scope: null, focusRing: true });
        for (const f of found)
          if (f.kind === "focus" || !restKeys.has(keyOf(f))) out.push({ ...f, state: "focus", target: targets[i] });
      } catch {
        /* not focusable */
      }
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
    }
  }
  return out;
}

/** WCAG failures only (excludes disabled-exempt and uncertain measurements). */
export const failuresOf = (fs: StateFinding[]) => fs.filter((f) => !f.pass && !f.disabled && !f.uncertain);

export function formatFailures(fs: StateFinding[]): string {
  return fs
    .map(
      (f) =>
        `  [${f.state}${f.target ? ` on ${f.target}` : ""}] ${f.kind} ${f.selector} "${f.text}" ` +
        `fg ${f.fg} on ${f.bg} = ${f.ratio.toFixed(2)} (needs ${f.required})${f.note ? ` {${f.note}}` : ""}`,
    )
    .join("\n");
}
