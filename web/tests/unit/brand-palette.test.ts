import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const tokens = readFileSync(resolve(process.cwd(), 'app/design-tokens.css'), 'utf8');
const globals = readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8');

function hex(name: string, css = tokens): string {
  const match = css.match(new RegExp(name + ':\\s*#([0-9a-f]{6})(?![0-9a-f])\\s*;', 'i'));
  if (!match) throw new Error('Missing hex token: ' + name);
  return match[1];
}

function luminance(color: string): number {
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

describe('V1 brand palette contract', () => {
  it.each([
    ['--brand-white', '--brand-forest'],
    ['--brand-forest', '--brand-sage'],
    ['--brand-ink', '--brand-ivory'],
    ['--brand-ink', '--brand-white'],
    ['--brand-muted', '--brand-ivory'],
  ])('%s on %s meets AA normal text contrast', (foreground, background) => {
    expect(contrast(hex(foreground), hex(background))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps success separate from brand and readable on white', () => {
    expect(tokens).toMatch(/--color-success:\s*var\(--good\);/);
    const success = hex('--good', globals);
    expect(success).not.toBe(hex('--brand-forest'));
    expect(contrast(success, hex('--brand-white'))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the preview focus outline visible against its surface', () => {
    expect(contrast(hex('--brand-forest'), hex('--brand-white'))).toBeGreaterThanOrEqual(3);
  });
});
