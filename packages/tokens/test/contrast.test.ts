/**
 * WCAG 2.1 contrast checks for the semantic color sets.
 *
 * Reads the built output (dist/tokens.json). `test/global-setup.ts` runs
 * build.mjs before the suite (and before this module is imported), so `pnpm test` works on a clean checkout.
 */
import { wcagContrast } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;

type Pair = [fg: string, bg: string, min: number];

const TEXT = 4.5; // SC 1.4.3, normal text
const UI = 3; // SC 1.4.11, UI component boundaries / focus indicators
const HINT = 1.5; // decorative dividers, not a WCAG requirement

const pairs: Pair[] = [
  ['foreground', 'background', TEXT],
  ['card-foreground', 'card', TEXT],
  ['popover-foreground', 'popover', TEXT],
  ['primary-foreground', 'primary', TEXT],
  ['secondary-foreground', 'secondary', TEXT],
  ['accent-foreground', 'accent', TEXT],
  ['muted-foreground', 'muted', TEXT],
  ['muted-foreground', 'background', TEXT],
  ['destructive', 'background', TEXT],
  // Success: tinted status text (Badge), and non-text marks such as arrows and icons.
  ['success', 'background', TEXT],
  ['success', 'card', TEXT],
  ['success', 'muted', TEXT],
  ['success', 'popover', TEXT],
  // Warning: the same uses as success.
  ['warning', 'background', TEXT],
  ['warning', 'card', TEXT],
  ['warning', 'muted', TEXT],
  ['warning', 'popover', TEXT],
  ['sidebar-foreground', 'sidebar', TEXT],
  ['sidebar-primary-foreground', 'sidebar-primary', TEXT],
  ['sidebar-accent-foreground', 'sidebar-accent', TEXT],
  ['border', 'background', HINT],
  ['input', 'background', UI],
  ['ring', 'background', UI],
  // AI marker: `ai` doubles as text (labels) and as a fill behind `ai-foreground`.
  ['ai-foreground', 'ai', TEXT],
  ['ai', 'background', TEXT],
  ['ai', 'card', TEXT],
  ['ai', 'ai-muted', TEXT],
  ['foreground', 'ai-muted', TEXT],
];

for (const theme of ['light', 'dark'] as const) {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };

  describe(`${theme} theme`, () => {
    it.each(pairs)('%s on %s >= %d', (fg, bg, min) => {
      const ratio = wcagContrast(color(fg), color(bg));
      expect(ratio, `${fg}/${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(min);
    });
  });
}
