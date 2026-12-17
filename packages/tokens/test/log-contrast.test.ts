/**
 * Log tokens (`log-*`) for the LogViewer.
 *
 * - Every ANSI colour, `log-foreground`, `log-muted`, `log-gutter` and
 *   `log-warning` is >= 4.5:1 as text on `log-background` (WCAG 1.4.3), in
 *   both themes.
 * - Highlight text is >= 4.5:1 on `log-highlight` and `log-highlight-current`.
 * - The current-match outline is >= 3:1 against `log-background` (WCAG 1.4.11).
 *
 * ANSI "black" and "white" are theme-relative so they stay readable: black is
 * the darkest neutral in light and a mid neutral in dark; white is a mid grey
 * in light and a near-white in dark. Bright variants step toward more emphasis
 * (lighter in dark, a little lighter in light, within the 4.5:1 floor).
 *
 * Reads dist/tokens.json, which test/global-setup.mjs rebuilds first.
 */
import { wcagContrast } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

const NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;
const ANSI = [...NAMES, ...NAMES.map((n) => `bright-${n}`)].map((n) => `log-ansi-${n}`);
const TEXT = 4.5;
const NON_TEXT = 3;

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

    it('current-match outline >= 3:1 on log-background', () => {
      const ratio = wcagContrast(color('log-highlight-current-outline'), bg);
      expect(ratio, `outline = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
    });
  });
}
