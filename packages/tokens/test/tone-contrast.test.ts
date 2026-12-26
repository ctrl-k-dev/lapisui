/**
 * Categorical tones (`tone-1` … `tone-5`): one accent color per item that
 * must be told apart from its neighbours, such as a release or a team. Not
 * status: `destructive`, `success` and `warning` stay the status roles.
 *
 * Each tone has the hue of the chart token with the same number, at a
 * lightness picked so the tone works as:
 * - a graphic (Meter fill and stripes, a border, a ring): >= 3:1 against
 *   background, card and the `muted` track (WCAG 1.4.11);
 * - text on the page: >= 4.5:1 against background and card (WCAG 1.4.3);
 * - a solid fill behind `tone-foreground` text (Badge, pressed Toggle):
 *   >= 4.5:1.
 * The five tones must also be distinct from each other, with the same
 * floors as the chart palette (OKLab ΔE ×100 >= 15, CIEDE2000 >= 12).
 *
 * Reads dist/tokens.json, which test/global-setup.mjs rebuilds first.
 */
import { differenceCiede2000, differenceEuclidean, oklch, wcagContrast } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

const TONES = ['tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5'] as const;
const TEXT = 4.5;
const NON_TEXT = 3;
const MIN_OKLAB = 15;
const MIN_CIEDE2000 = 12;
const MAX_HUE_DRIFT = 20; // degrees from chart-N

const oklab = differenceEuclidean('oklab');
const ciede2000 = differenceCiede2000();

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };

  describe(`${theme} categorical tones`, () => {
    it.each(TONES)('%s as a graphic >= 3:1 on background, card and muted', (tone) => {
      for (const surface of ['background', 'card', 'muted']) {
        const ratio = wcagContrast(color(tone), color(surface));
        expect(ratio, `${tone}/${surface} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
      }
    });

    it.each(TONES)('%s as text >= 4.5:1 on background and card', (tone) => {
      for (const surface of ['background', 'card']) {
        const ratio = wcagContrast(color(tone), color(surface));
        expect(ratio, `${tone}/${surface} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
      }
    });

    it.each(TONES)('tone-foreground on %s >= 4.5:1', (tone) => {
      const ratio = wcagContrast(color('tone-foreground'), color(tone));
      expect(ratio, `tone-foreground/${tone} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(TEXT);
    });

    it.each(TONES)('%s keeps the hue of the chart token with its number', (tone) => {
      const a = oklch(color(tone))?.h ?? 0;
      const b = oklch(color(tone.replace('tone', 'chart')))?.h ?? 0;
      const drift = Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
      expect(drift, `${tone} hue ${a.toFixed(0)} vs chart ${b.toFixed(0)}`).toBeLessThanOrEqual(MAX_HUE_DRIFT);
    });

    it('tones are mutually distinct', () => {
      for (const [i, a] of TONES.entries()) {
        for (const b of TONES.slice(i + 1)) {
          const d = oklab(color(a), color(b)) * 100;
          const d2 = ciede2000(color(a), color(b));
          expect(d, `${a} vs ${b} OKLab ΔE ${d.toFixed(1)}`).toBeGreaterThanOrEqual(MIN_OKLAB);
          expect(d2, `${a} vs ${b} ΔE00 ${d2.toFixed(1)}`).toBeGreaterThanOrEqual(MIN_CIEDE2000);
        }
      }
    });
  });
}
