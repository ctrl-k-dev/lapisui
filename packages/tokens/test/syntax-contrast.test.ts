/**
 * Syntax colours (`syntax-*`) for CodeBlock: every role, and the plain
 * foreground, is >= 4.5:1 as text (WCAG 1.4.3) on the code surface in both
 * themes. The surface is `bg-muted/50` over the page or a card, as in
 * packages/react/src/components/code-block.tsx, and the bare page in the docs'
 * code editor.
 *
 * Reads dist/tokens.json, which test/global-setup.mjs rebuilds first.
 */
import { interpolate, wcagContrast, type Color } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;
const ROLES = ['comment', 'punctuation', 'keyword', 'string', 'function', 'property', 'constant'].map((role) => `syntax-${role}`);

describe.each(['light', 'dark'])('%s syntax colours', (theme) => {
  const color = (name: string): string => {
    const value = flat[`semantic.${theme}.${name}`];
    if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.${name}`);
    return value;
  };
  const over = (top: string, bottom: string, alpha: number): Color => interpolate([bottom, top], 'rgb')(alpha);

  describe.each([
    ['muted/50 on background', over(color('muted'), color('background'), 0.5)],
    ['muted/50 on card', over(color('muted'), color('card'), 0.5)],
    ['background', color('background')],
  ])('on %s', (_name, surface) => {
    it.each([...ROLES, 'foreground'])('%s >= 4.5:1', (token) => {
      const ratio = wcagContrast(color(token), surface);
      expect(ratio, `${token} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('has a test for every role', () => {
    const names = Object.keys(flat).filter((key) => key.startsWith(`semantic.${theme}.syntax-`));
    expect(names.map((name) => name.split('.').at(-1)).sort()).toEqual([...ROLES].sort());
  });
});
