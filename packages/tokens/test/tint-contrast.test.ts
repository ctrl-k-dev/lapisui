/**
 * Contrast for text drawn on a translucent tint of its own color, e.g. the
 * destructive Button (`bg-destructive/10 text-destructive`) and its hover state.
 *
 * Tailwind's `bg-x/NN` is `color-mix(in oklab, x NN%, transparent)`, which the
 * browser composites over the surface below in gamma-encoded sRGB. We do the same
 * here, then measure the text color against the composited result.
 */
import { formatHex, rgb, wcagContrast, type Rgb } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

function over(fg: string, bg: string, alpha: number): Rgb {
  const f = rgb(fg);
  const b = rgb(bg);
  if (!f || !b) throw new Error(`cannot parse ${fg} / ${bg}`);
  const mix = (x: number, y: number) => x * alpha + y * (1 - alpha);
  return { mode: 'rgb', r: mix(f.r, b.r), g: mix(f.g, b.g), b: mix(f.b, b.b) };
}

type Tint = [label: string, text: string, tint: string, alpha: number, surface: string];

// Keep in sync with packages/react/src/components/{button,badge,bubble,alert-dialog,dropdown-menu}.tsx.
// Buttons, badges and bubbles sit on the page, on cards and on muted panels, so
// each tint is checked over all three surfaces.
const SURFACES = ['background', 'card', 'muted'] as const;
const onSurfaces = (label: string, alpha: number, token = 'destructive'): Tint[] =>
  SURFACES.map((surface) => [label, token, token, alpha, surface]);

const tints: Record<'light' | 'dark', Tint[]> = {
  light: [
    ...onSurfaces('button/badge/bubble destructive', 0.08),
    ...onSurfaces('button/badge/bubble destructive :hover', 0.12),
    ...onSurfaces('badge success', 0.08, 'success'),
    ...onSurfaces('badge success :hover', 0.12, 'success'),
    ...onSurfaces('badge warning', 0.08, 'warning'),
    ...onSurfaces('badge warning :hover', 0.12, 'warning'),
    ['alert dialog destructive media', 'destructive', 'destructive', 0.08, 'popover'],
    ['menu item destructive :focus', 'destructive', 'destructive', 0.1, 'popover'],
  ],
  dark: [
    ...onSurfaces('button/badge/bubble destructive', 0.1),
    ...onSurfaces('button/badge/bubble destructive :hover', 0.15),
    ...onSurfaces('badge success', 0.1, 'success'),
    ...onSurfaces('badge success :hover', 0.15, 'success'),
    ...onSurfaces('badge warning', 0.1, 'warning'),
    ...onSurfaces('badge warning :hover', 0.15, 'warning'),
    ['alert dialog destructive media', 'destructive', 'destructive', 0.1, 'popover'],
    ['menu item destructive :focus', 'destructive', 'destructive', 0.2, 'popover'],
  ],
};

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };

  describe(`${theme} theme tints`, () => {
    it.each(tints[theme])('%s: %s on %s/%d over %s >= 4.5', (_label, text, tint, alpha, surface) => {
      const ratio = wcagContrast(color(text), over(color(tint), color(surface), alpha));
      expect(ratio, `${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    });
  });
}

/**
 * Focus indicators (WCAG 1.4.11 / 2.4.13): the ring or border drawn on focus must
 * reach 3:1 against the surface the control sits on. Keep in sync with
 * `focus-visible:ring-ring/75` (all controls), `focus-visible:border-destructive`
 * and `dark:focus-visible:ring-destructive/60` (destructive Button/Badge),
 * `dark:focus-visible:ring-success/60` (success Badge),
 * `dark:focus-visible:ring-warning/60` (warning Badge), and
 * `aria-invalid:focus-visible:ring-destructive/60` (invalid form controls).
 */
type Indicator = [label: string, color: string, alpha: number, surface: string];

const indicators: Record<'light' | 'dark', Indicator[]> = {
  light: [
    ['focus ring', 'ring', 0.75, 'background'],
    ['focus ring on muted', 'ring', 0.75, 'muted'],
    ['focus ring on card', 'ring', 0.75, 'card'],
    ['focus ring on popover', 'ring', 0.75, 'popover'],
    ['destructive focus border', 'destructive', 1, 'background'],
    ['invalid focus ring', 'destructive', 0.6, 'background'],
  ],
  dark: [
    ['focus ring', 'ring', 0.75, 'background'],
    ['focus ring on muted', 'ring', 0.75, 'muted'],
    ['focus ring on card', 'ring', 0.75, 'card'],
    ['focus ring on popover', 'ring', 0.75, 'popover'],
    ['destructive focus ring', 'destructive', 0.6, 'background'],
    ['success focus ring', 'success', 0.6, 'background'],
    ['warning focus ring', 'warning', 0.6, 'background'],
    ['invalid focus ring', 'destructive', 0.6, 'background'],
  ],
};

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };

  describe(`${theme} theme focus indicators`, () => {
    it.each(indicators[theme])('%s: %s/%d over %s >= 3', (_label, indicator, alpha, surface) => {
      const ratio = wcagContrast(over(color(indicator), color(surface), alpha), color(surface));
      expect(ratio, `${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(3);
    });
  });
}

/**
 * Callout: text at 78% and links on its surfaces. Keep in sync with
 * packages/react/src/components/callout.tsx. The glow is at its full strength
 * only in the corner. At most 40% of it is left under a link in CalloutActions.
 * The grid of the other variants is `border` at 60%.
 */
for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };
  const hex = (c: Rgb) => formatHex(c);
  const surfaces: [label: string, surface: string, link: string][] = [
    ['tint', color('callout'), color('callout')],
    ['glow', color('callout-glow'), hex(over(color('callout-glow'), color('callout'), 0.4))],
    ['grid line', hex(over(color('border'), color('popover'), 0.6)), hex(over(color('border'), color('popover'), 0.6))],
  ];

  describe(`${theme} theme callout`, () => {
    it.each(surfaces)('text and links on the %s >= 4.5', (_label, surface, link) => {
      expect(wcagContrast(over(color('popover-foreground'), surface, 0.78), surface)).toBeGreaterThanOrEqual(4.5);
      expect(wcagContrast(color('primary'), link)).toBeGreaterThanOrEqual(4.5);
    });

    it('draws a focus ring and beacon that stand out >= 3', () => {
      const ring = over(color('ring'), color('callout'), 0.75);
      expect(wcagContrast(ring, color('callout'))).toBeGreaterThanOrEqual(3);
      expect(wcagContrast(color('primary'), color('background'))).toBeGreaterThanOrEqual(3);
      expect(wcagContrast(color('muted-foreground'), color('background'))).toBeGreaterThanOrEqual(3);
    });
  });
}
