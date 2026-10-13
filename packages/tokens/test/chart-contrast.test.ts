/**
 * Chart palette checks (WCAG 2.1 SC 1.4.11, non-text contrast).
 *
 * Each categorical chart color is a graphical object that must reach 3:1
 * against the page background in its theme. Hues must also stay apart, so
 * neighbouring series are not told apart by lightness alone.
 *
 * Reads dist/tokens.json, which test/global-setup.mjs rebuilds first.
 */
import { differenceEuclidean, wcagContrast } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

const CHART = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] as const;
const NON_TEXT = 3; // SC 1.4.11
const MIN_DELTA_E = 0.15; // OKLab distance between any two series colors

const deltaE = differenceEuclidean('oklab');

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };

  describe(`${theme} chart palette`, () => {
    it.each(CHART)('%s on background >= 3:1', (name) => {
      const ratio = wcagContrast(color(name), color('background'));
      expect(ratio, `${name}/background = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
    });

    it('series colors are mutually distinguishable', () => {
      for (const [i, a] of CHART.entries()) {
        for (const b of CHART.slice(i + 1)) {
          const d = deltaE(color(a), color(b));
          expect(d, `${a} vs ${b} ΔE ${d.toFixed(3)}`).toBeGreaterThanOrEqual(MIN_DELTA_E);
        }
      }
    });
  });
}
