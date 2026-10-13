/**
 * Color-vision-deficiency checks for the categorical chart palette.
 *
 * Each theme's chart-1..5 values are run through culori's Machado, Oliveira &
 * Fernandes (2009) simulation at severity 1 for protanopia, deuteranopia and
 * tritanopia. Every pair is checked, not only neighbours: a pie or donut puts
 * any two series side by side.
 *
 * Thresholds:
 * - OKLab ΔE ×100 >= 8 under each simulation. This is the dataviz method's CVD
 *   target, calibrated to the same Machado model at severity 1 (6-8 is a floor
 *   that is only legal with secondary encoding; we hold the target).
 * - OKLab ΔE ×100 >= 15 with normal vision (the method's normal-vision floor).
 * - CIEDE2000 >= 12 under each simulation and with normal vision, as a
 *   perceptual cross-check. 12 is several times the ~2 just-noticeable
 *   difference and clears the ~10 "different at a glance" level used for
 *   categorical palettes. A stricter 20 cannot be met: in light mode every
 *   series must sit at 3:1 against white, which squeezes five hues into a
 *   narrow lightness band, and the best five-hue set from our ramps tops out
 *   near 15.
 *
 * Simulated contrast: each series must still reach 3:1 against the background
 * under every simulation. Protanopes see reds and pinks darker, so a color
 * that clears 3:1 for typical vision can vanish into a dark background.
 *
 * Grayscale rule: a pair passes if its OKLCH lightness differs by >= 0.08
 * (readable when printed in grayscale or with no hue perception at all), OR
 * it clears both ΔE gates under all three simulations. Pairs that rely on the
 * second branch must not rely on color alone in grayscale: charts ship
 * patterns, markers or direct labels for that case.
 *
 * Reads dist/tokens.json, which test/global-setup.mjs rebuilds first.
 */
import {
  type Color,
  differenceCiede2000,
  differenceEuclidean,
  filterDeficiencyDeuter,
  filterDeficiencyProt,
  filterDeficiencyTrit,
  oklch,
  parse,
  wcagContrast,
} from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

const CHART = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] as const;
const MIN_CVD_OKLAB = 8;
const MIN_NORMAL_OKLAB = 15;
const MIN_CIEDE2000 = 12;
const MIN_GRAY_DELTA_L = 0.08;
const NON_TEXT = 3;

const ciede2000 = differenceCiede2000();
const oklabDelta = differenceEuclidean('oklab');

const SIMULATIONS = {
  protanopia: filterDeficiencyProt(1),
  deuteranopia: filterDeficiencyDeuter(1),
  tritanopia: filterDeficiencyTrit(1),
} as const satisfies Record<string, (c: Color) => Color>;

type Pair = readonly [(typeof CHART)[number], (typeof CHART)[number]];
const PAIRS: Pair[] = CHART.flatMap((a, i) => CHART.slice(i + 1).map((b) => [a, b] as const));

function distances(a: Color, b: Color) {
  return { de2000: ciede2000(a, b), oklab: oklabDelta(a, b) * 100 };
}

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): Color => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    const parsed = parse(value);
    if (!parsed) throw new Error(`unparseable semantic.${theme}.${name}: ${value}`);
    return parsed;
  };

  describe(`${theme} chart palette under color-vision deficiency`, () => {
    it.each(CHART)('%s on background >= 3:1', (name) => {
      const ratio = wcagContrast(color(name), color('background'));
      expect(ratio, `${name}/background = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
    });

    it('every pair is distinct with normal vision', () => {
      for (const [a, b] of PAIRS) {
        const d = distances(color(a), color(b));
        expect(d.oklab, `${a} vs ${b} OKLab ΔE ${d.oklab.toFixed(1)}`).toBeGreaterThanOrEqual(
          MIN_NORMAL_OKLAB,
        );
        expect(d.de2000, `${a} vs ${b} ΔE00 ${d.de2000.toFixed(1)}`).toBeGreaterThanOrEqual(
          MIN_CIEDE2000,
        );
      }
    });

    for (const [sim, filter] of Object.entries(SIMULATIONS)) {
      it(`every series keeps 3:1 against the background under ${sim}`, () => {
        for (const name of CHART) {
          const ratio = wcagContrast(filter(color(name)), color('background'));
          expect(ratio, `${sim}: ${name}/background = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(NON_TEXT);
        }
      });

      it(`every pair is distinct under ${sim}`, () => {
        for (const [a, b] of PAIRS) {
          const d = distances(filter(color(a)), filter(color(b)));
          expect(d.oklab, `${sim}: ${a} vs ${b} OKLab ΔE ${d.oklab.toFixed(1)}`).toBeGreaterThanOrEqual(
            MIN_CVD_OKLAB,
          );
          expect(d.de2000, `${sim}: ${a} vs ${b} ΔE00 ${d.de2000.toFixed(1)}`).toBeGreaterThanOrEqual(
            MIN_CIEDE2000,
          );
        }
      });
    }

    it('every pair separates in grayscale by lightness or under all simulations', () => {
      for (const [a, b] of PAIRS) {
        const deltaL = Math.abs((oklch(color(a))?.l ?? 0) - (oklch(color(b))?.l ?? 0));
        const byLightness = deltaL >= MIN_GRAY_DELTA_L;
        const bySimulation = Object.values(SIMULATIONS).every((filter) => {
          const d = distances(filter(color(a)), filter(color(b)));
          return d.oklab >= MIN_CVD_OKLAB && d.de2000 >= MIN_CIEDE2000;
        });
        expect(
          byLightness || bySimulation,
          `${a} vs ${b}: ΔL ${deltaL.toFixed(3)} and fails a simulation`,
        ).toBe(true);
      }
    });
  });
}
