import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// src/index.css の色トークンを読み、文字と背景の組がWCAGのコントラスト比を満たすか検査する
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`missing block: ${selector}`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const dark = block(':root,\n:root[data-theme=\'dark\']');
const themes = {
  dark,
  light: { ...dark, ...block(":root[data-theme='light']") },
  high: { ...dark, ...block(":root[data-contrast='high']") },
};
const AA = 4.5;
const AAA = 7;
const NON_TEXT = 3;

describe.each(Object.entries(themes))('コントラスト: %s', (name, c) => {
  const min = name === 'high' ? AAA : AA;
  const backgrounds = ['bg', 'surface', 'surface-raised'] as const;
  const texts = ['fg', 'fg-muted', 'accent-text', 'gold', 'shard', 'danger', 'ok'] as const;

  it.each(backgrounds.flatMap((bg) => texts.map((fg) => [fg, bg] as const)))('%s は %s の上で読める', (fg, bg) => {
    expect(ratio(c[fg]!, c[bg]!)).toBeGreaterThanOrEqual(min);
  });

  it('--accent-fg は --accent の上で読める', () => {
    // ダークの琥珀と高コントラストは7:1以上、ライトの茶色＋白文字は4.5:1以上
    expect(ratio(c['accent-fg']!, c.accent!)).toBeGreaterThanOrEqual(name === 'light' ? AA : AAA);
  });

  it.each(backgrounds)('--line-strong は %s の上で3:1以上', (bg) => {
    expect(ratio(c['line-strong']!, c[bg]!)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it('--accent は --bg と3:1以上離れている', () => {
    expect(ratio(c.accent!, c.bg!)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(['r-common', 'r-rare', 'r-epic', 'r-legend', 'r-mythic'] as const)('レア度の枠色 --%s は surface / surface-raised と3:1以上', (token) => {
    expect(ratio(c[token]!, c.surface!)).toBeGreaterThanOrEqual(NON_TEXT);
    expect(ratio(c[token]!, c['surface-raised']!)).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each(['gold', 'shard', 'danger', 'ok'] as const)('--%s のバーは軌道（surface-raised）と3:1以上', (token) => {
    expect(ratio(c[token]!, c['surface-raised']!)).toBeGreaterThanOrEqual(NON_TEXT);
  });
});
