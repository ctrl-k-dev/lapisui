/**
 * Contrast for text drawn on a translucent tint of its own color, e.g. the
 * destructive Button (`bg-destructive/10 text-destructive`) and its hover state.
 *
 * Tailwind's `bg-x/NN` is `color-mix(in oklab, x NN%, transparent)`, which the
 * browser composites over the surface below in gamma-encoded sRGB. We do the same
 * here, then measure the text color against the composited result.
 */
import { rgb, wcagContrast, type Rgb } from 'culori';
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

// Keep in sync with packages/react/src/components/{button,badge,dropdown-menu}.tsx.
const tints: Record<'light' | 'dark', Tint[]> = {
  light: [
    ['button destructive', 'destructive', 'destructive', 0.1, 'background'],
    ['button destructive :hover', 'destructive', 'destructive', 0.15, 'background'],
    ['badge destructive link :hover', 'destructive', 'destructive', 0.15, 'background'],
    ['menu item destructive :focus', 'destructive', 'destructive', 0.1, 'popover'],
  ],
  dark: [
    ['button destructive', 'destructive', 'destructive', 0.2, 'background'],
    ['button destructive :hover', 'destructive', 'destructive', 0.25, 'background'],
    ['badge destructive link :hover', 'destructive', 'destructive', 0.25, 'background'],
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
