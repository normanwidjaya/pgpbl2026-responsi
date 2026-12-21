import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  THEME_STORAGE_KEY,
  resolveThemeMode,
} from './ThemeProvider';
import { colors, shadows } from './tokens';

const projectRoot = process.cwd();
const css = readFileSync(join(projectRoot, 'src/styles/global.css'), 'utf8');

/** Names of the custom properties declared inside the first matching block. */
function declaredVariables(selector: string): Set<string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Missing CSS block for ${selector}`);
  const end = css.indexOf('\n}', start);
  const block = css.slice(start, end);
  return new Set(
    [...block.matchAll(/(--pk-[a-z0-9-]+)\s*:/g)].map((match) => match[1]),
  );
}

const lightVariables = declaredVariables(':root');
const darkVariables = declaredVariables("html[data-theme='dark']");

function walkSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) return walkSourceFiles(full);
    return /\.(tsx?|css)$/.test(entry) && !entry.includes('.test.')
      ? [full]
      : [];
  });
}

describe('theme mode resolution', () => {
  it('prefers an explicit saved choice over the system preference', () => {
    expect(resolveThemeMode('dark', false)).toBe('dark');
    expect(resolveThemeMode('light', true)).toBe('light');
  });

  it('falls back to prefers-color-scheme when nothing is saved', () => {
    expect(resolveThemeMode(null, true)).toBe('dark');
    expect(resolveThemeMode(null, false)).toBe('light');
    expect(resolveThemeMode(undefined, true)).toBe('dark');
  });

  it('ignores unexpected stored values', () => {
    expect(resolveThemeMode('sepia', false)).toBe('light');
    expect(resolveThemeMode('', true)).toBe('dark');
    expect(resolveThemeMode('DARK', false)).toBe('light');
  });

  it('exposes the storage key used by the pre-paint boot script', () => {
    const html = readFileSync(join(projectRoot, 'public/index.html'), 'utf8');
    expect(THEME_STORAGE_KEY).toBe('petakerja:theme:v1');
    expect(html).toContain(THEME_STORAGE_KEY);
    expect(html).toContain('data-theme');
  });
});

describe('theme tokens', () => {
  it('maps every theme-aware colour to a CSS custom property', () => {
    const fixed = new Set([
      'forestDeep',
      'lime',
      'cream',
      'white',
      'black',
      'transparent',
    ]);
    for (const [name, value] of Object.entries(colors)) {
      if (fixed.has(name)) {
        expect(value).not.toMatch(/^var\(/);
        continue;
      }
      expect(value, `${name} should reference a --pk-* token`).toMatch(
        /^var\(--pk-[a-z0-9-]+\)$/,
      );
    }
  });

  it('defines every light and shadow token in both palettes', () => {
    const referenced = [
      ...Object.values(colors),
      ...Object.values(shadows).map((entry) => entry.boxShadow),
    ]
      .flatMap((value) => [...value.matchAll(/var\((--pk-[a-z0-9-]+)\)/g)])
      .map((match) => match[1]);

    expect(referenced.length).toBeGreaterThan(0);
    for (const variable of new Set(referenced)) {
      expect(lightVariables.has(variable), `light: ${variable}`).toBe(true);
      expect(darkVariables.has(variable), `dark: ${variable}`).toBe(true);
    }
  });

  it('defines both palettes for every --pk-* variable used in the source', () => {
    // `--pk-color` is not a palette token: it is set inline on each map pin /
    // draft handle (always with a fallback in CSS), so skip it here.
    const localVariables = new Set(['--pk-color']);
    const used = new Set<string>();
    for (const file of walkSourceFiles(join(projectRoot, 'src'))) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/var\((--pk-[a-z0-9-]+)/g)) {
        used.add(match[1]);
      }
      for (const match of text.matchAll(/token\('([a-z0-9-]+)'\)/g)) {
        used.add(`--pk-${match[1]}`);
      }
    }

    expect(used.size).toBeGreaterThan(30);
    for (const variable of used) {
      if (localVariables.has(variable)) continue;
      expect(lightVariables.has(variable), `light: ${variable}`).toBe(true);
      expect(darkVariables.has(variable), `dark: ${variable}`).toBe(true);
    }
  });

  it('uses distinct, fully defined dark values for key surfaces', () => {
    for (const name of [
      '--pk-canvas',
      '--pk-surface',
      '--pk-ink',
      '--pk-border',
      '--pk-forest',
      '--pk-feature-forest',
    ]) {
      expect(lightVariables.has(name)).toBe(true);
      expect(darkVariables.has(name)).toBe(true);
    }
    // Dark surface must actually be dark, light surface must be light.
    const getHex = (selector: string, name: string) => {
      const start = css.indexOf(`${selector} {`);
      const end = css.indexOf('\n}', start);
      const block = css.slice(start, end);
      const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
      if (!match) throw new Error(`No hex value for ${name} in ${selector}`);
      return match[1];
    };
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map((index) =>
        parseInt(hex.slice(index, index + 2), 16) / 255,
      );
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    expect(luminance(getHex(':root', '--pk-canvas'))).toBeGreaterThan(0.8);
    expect(
      luminance(getHex("html[data-theme='dark']", '--pk-canvas')),
    ).toBeLessThan(0.15);
  });
});
