/**
 * Elevation and layer tokens: every level exists in both themes, each shadow is a
 * parseable CSS box-shadow list, the scale grows with the level, and dark mode
 * uses lighter (lower-alpha) drop shadows plus a top highlight.
 */
import { readFileSync } from 'node:fs';
import { parse } from 'culori';
import { describe, expect, it } from 'vitest';
import tokensJson from '../dist/tokens.json' with { type: 'json' };

const flat: Record<string, unknown> = tokensJson;
const css = readFileSync(new URL('../dist/css/tokens.css', import.meta.url), 'utf8');

const LEVELS = ['flat', 'raised', 'floating', 'overlay', 'toast'] as const;
const THEMES = ['light', 'dark'] as const;
const LAYERS = { base: 0, raised: 10, dropdown: 20, sticky: 30, overlay: 40, modal: 50, popover: 60, toast: 70 };

interface Layer {
  inset: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  alpha: number;
}

/** Splits on commas outside parentheses. */
function splitTop(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '(') depth++;
    else if (value[i] === ')') depth--;
    else if (value[i] === ',' && depth === 0) {
      parts.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}

const LAYER_RE = /^(inset )?(-?\d+(?:\.\d+)?px) (-?\d+(?:\.\d+)?px) (\d+(?:\.\d+)?px) (-?\d+(?:\.\d+)?px) (.+)$/;

function parseShadow(value: string): Layer[] {
  return splitTop(value).map((part) => {
    const match = LAYER_RE.exec(part);
    if (!match) throw new Error(`unparseable shadow layer: "${part}"`);
    const color = parse(match[6]!);
    if (!color) throw new Error(`unparseable shadow color: "${match[6]}"`);
    return {
      inset: Boolean(match[1]),
      x: parseFloat(match[2]!),
      y: parseFloat(match[3]!),
      blur: parseFloat(match[4]!),
      spread: parseFloat(match[5]!),
      alpha: color.alpha ?? 1,
    };
  });
}

function shadow(theme: (typeof THEMES)[number], level: (typeof LEVELS)[number]): string {
  const value = flat[`semantic.${theme}.shadow.${level}`];
  if (typeof value !== 'string') throw new Error(`missing semantic.${theme}.shadow.${level}`);
  return value;
}

const drops = (layers: Layer[]) => layers.filter((l) => !l.inset);
const maxAlpha = (layers: Layer[]) => Math.max(0, ...drops(layers).map((l) => l.alpha));
/** Rough visual weight: how far the largest drop layer reaches below the surface. */
const reach = (layers: Layer[]) => Math.max(0, ...drops(layers).map((l) => l.y + l.blur + l.spread));

/** Declarations inside the first `selector { ... }` block of tokens.css. */
function block(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  return new Map([...body.matchAll(/--([\w-]+):\s*([^;]*);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

describe('elevation tokens', () => {
  for (const theme of THEMES) {
    describe(theme, () => {
      it.each(LEVELS)('shadow.%s parses as a box-shadow list', (level) => {
        const layers = parseShadow(shadow(theme, level));
        expect(layers.length).toBeGreaterThan(0);
        for (const l of layers) {
          expect(l.alpha).toBeGreaterThanOrEqual(0);
          expect(l.alpha).toBeLessThanOrEqual(0.25);
        }
      });

      it('flat casts no shadow', () => {
        expect(maxAlpha(parseShadow(shadow(theme, 'flat')))).toBe(0);
      });

      it('each level reaches further than the one below', () => {
        const reaches = LEVELS.map((level) => reach(parseShadow(shadow(theme, level))));
        for (let i = 1; i < reaches.length; i++) expect(reaches[i]!).toBeGreaterThan(reaches[i - 1]!);
      });

      it.each(LEVELS)('elevation-border.%s is a color', (level) => {
        const value = flat[`semantic.${theme}.elevation-border.${level}`];
        expect(typeof value).toBe('string');
        expect(parse(value as string)).toBeDefined();
      });
    });
  }

  it.each(LEVELS)('dark shadow.%s is no stronger than light', (level) => {
    expect(maxAlpha(parseShadow(shadow('dark', level)))).toBeLessThanOrEqual(
      maxAlpha(parseShadow(shadow('light', level))),
    );
  });

  it.each(LEVELS.slice(1))('dark shadow.%s has a top highlight matching elevation-border', (level) => {
    const layers = parseShadow(shadow('dark', level));
    const highlight = layers.find((l) => l.inset && l.y === 1 && l.blur === 0);
    expect(highlight).toBeDefined();
    const border = parse(flat[`semantic.dark.elevation-border.${level}`] as string);
    expect(highlight!.alpha).toBeCloseTo(border?.alpha ?? 1, 5);
    expect(highlight!.alpha).toBeGreaterThan(0);
  });

  it('highlights grow with the level in dark mode', () => {
    const alphas = LEVELS.map((level) => parse(flat[`semantic.dark.elevation-border.${level}`] as string)?.alpha ?? 1);
    for (let i = 1; i < alphas.length; i++) expect(alphas[i]!).toBeGreaterThan(alphas[i - 1]!);
  });

  it('light mode has no highlight', () => {
    for (const level of LEVELS) expect(parseShadow(shadow('light', level)).some((l) => l.inset)).toBe(false);
  });

  it('emits --shadow-* and --elevation-border-* in :root, .light and .dark', () => {
    const root = block(':root,\n.light');
    const dark = block('.dark');
    for (const level of LEVELS) {
      expect(root.get(`shadow-${level}`)).toBe(shadow('light', level));
      expect(dark.get(`shadow-${level}`)).toBe(shadow('dark', level));
      expect(root.has(`elevation-border-${level}`)).toBe(true);
      expect(dark.has(`elevation-border-${level}`)).toBe(true);
    }
  });
});

describe('layer tokens', () => {
  it('emits the z-index scale as --layer-* in ascending order', () => {
    const root = block(':root');
    for (const [name, value] of Object.entries(LAYERS)) {
      expect(flat[`layer.${name}`]).toBe(value);
      expect(root.get(`layer-${name}`)).toBe(String(value));
    }
  });
});
