/**
 * Log tokens (`log-*`) for the LogViewer.
 *
 * - Every ANSI colour, `log-foreground`, `log-muted`, `log-gutter` and
 *   `log-warning` is >= 4.5:1 as text on `log-background` (WCAG 1.4.3), in
 *   both themes.
 * - Highlight text is >= 4.5:1 on `log-highlight` and `log-highlight-current`.
 * - The same text is >= 4.5:1 on every row tint: error, warning, active and
 *   selected. Tone text (`text-log-tone`) and the syntax colours too.
 * - `log-background` as text is >= 4.5:1 on every ANSI fill.
 * - The active and selected gutter bars are >= 3:1 against `log-background`
 *   (WCAG 1.4.11).
 * - The current-match outline is >= 3:1 against `log-background` (WCAG 1.4.11).
 *
 * ANSI "black" and "white" are theme-relative so they stay readable: black is
 * the darkest neutral in light and a mid neutral in dark; white is a mid grey
 * in light and a near-white in dark. Bright variants step toward more emphasis
 * (lighter in dark, a little lighter in light, within the 4.5:1 floor).
 *
 * Reads dist/tokens.json, which test/global-setup.mjs rebuilds first.
 */
import { interpolate, rgb, wcagContrast, type Color, type Rgb } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

const NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;
const ANSI = [...NAMES, ...NAMES.map((n) => `bright-${n}`)].map((n) => `log-ansi-${n}`);
const TEXT = 4.5;
const NON_TEXT = 3;

/** Row tints, as [token, opacity]. Keep in sync with `rowTint` in packages/react/src/components/log-viewer.tsx. */
const ROW_TINTS = {
  light: { error: ['destructive', 0.05], warning: ['log-warning', 0.05], active: ['foreground', 0.05], selected: ['primary', 0.06] },
  dark: { error: ['destructive', 0.05], warning: ['log-warning', 0.05], active: ['foreground', 0.05], selected: ['primary', 0.15] },
} as const;
const TONES = [1, 2, 3, 4, 5].map((n) => `tone-${n}`);
/** `--color-log-tone` in packages/react/src/styles/globals.css: this share of the tone, the rest log-foreground. */
const TONE_SHARE = 0.85;

function over(fg: string, bg: string, alpha: number): Rgb {
  const f = rgb(fg);
  const b = rgb(bg);
  if (!f || !b) throw new Error(`cannot parse ${fg} / ${bg}`);
  const mix = (x: number, y: number) => x * alpha + y * (1 - alpha);
  return { mode: 'rgb', r: mix(f.r, b.r), g: mix(f.g, b.g), b: mix(f.b, b.b) };
}

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };
  const bg = color('log-background');

  describe(`${theme} log tokens`, () => {
    it.each(ANSI)('%s as text >= 4.5:1 on log-background', (token) => {
      const ratio = wcagContrast(color(token), bg);
      expect(ratio, `${token} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
    });

    it.each(['log-foreground', 'log-muted', 'log-gutter', 'log-warning'])(
      '%s as text >= 4.5:1 on log-background',
      (token) => {
        const ratio = wcagContrast(color(token), bg);
        expect(ratio, `${token} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
      },
    );

    it.each(['log-highlight', 'log-highlight-current'])(
      'log-highlight-foreground on %s >= 4.5:1',
      (fill) => {
        const ratio = wcagContrast(color('log-highlight-foreground'), color(fill));
        expect(ratio, `${fill} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
      },
    );

    const surfaces: [string, string | Color][] = [
      ['log-background', bg],
      ...Object.entries(ROW_TINTS[theme]).map(([name, [token, alpha]]): [string, Color] => [
        `${name} row`,
        over(color(token), bg, alpha),
      ]),
    ];
    describe.each(surfaces)('text on %s', (_name, surface) => {
      it.each([...ANSI, 'log-foreground', 'log-muted', 'log-warning', 'destructive', 'success'])('%s >= 4.5:1', (token) => {
        const ratio = wcagContrast(color(token), surface);
        expect(ratio, `${token} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
      });

      it.each(TONES)('%s text >= 4.5:1', (tone) => {
        const text = interpolate([color('log-foreground'), color(tone)], 'oklab')(TONE_SHARE);
        const ratio = wcagContrast(text, surface);
        expect(ratio, `${tone} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
      });
    });

    it.each([...ANSI, 'log-foreground'])('log-background text on a %s fill >= 4.5:1', (fill) => {
      const ratio = wcagContrast(bg, color(fill));
      expect(ratio, `${fill} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
    });

    it.each(['ring', 'primary'])('%s gutter bar >= 3:1 on log-background', (token) => {
      const ratio = wcagContrast(color(token), bg);
      expect(ratio, `${token} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
    });

    it('current-match outline >= 3:1 on log-background', () => {
      const ratio = wcagContrast(color('log-highlight-current-outline'), bg);
      expect(ratio, `outline = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
    });
  });
}
