import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function darkToken(css: string, name: string): string {
  const darkBlock = css.match(/:root\[data-color-scheme="dark"\]\s*\{([\s\S]*?)\n\s*\}/)?.[1] ?? '';
  const match = darkBlock.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
  if (!match) throw new Error(`Missing dark token ${name}`);
  return match[1].trim();
}

describe('main app visual polish contracts', () => {
  it('orders dark surface elevation monotonically in classic and theme palettes', () => {
    const tokens = read('src/design-tokens.css');
    const classicOrder = ['--paper', '--paper-pure', '--surface', '--surface-raised', '--surface-overlay']
      .map(name => hexLuminance(darkToken(tokens, name)));
    for (let i = 1; i < classicOrder.length; i++) {
      expect(classicOrder[i]).toBeGreaterThan(classicOrder[i - 1]!);
    }

    const appearance = read('src/appearance.css');
    const darkThemed = appearance.match(/:root\[data-color-scheme="dark"\]\[data-theme\]:not\(\[data-theme="blue"\]\)\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const lightness = (name: string) => Number(darkThemed.match(new RegExp(`${name}\\s*:\\s*oklch\\(([\\d.]+)%`))?.[1]);
    const paletteOrder = ['--paper', '--paper-pure', '--surface', '--surface-raised', '--surface-overlay'].map(lightness);
    for (let i = 1; i < paletteOrder.length; i++) {
      expect(paletteOrder[i]).toBeGreaterThan(paletteOrder[i - 1]!);
    }
  });

  it('uses theme-tinted setting icons without hardcoded candy colors', () => {
    const ds = read('src/design-system.css');
    expect(ds).toMatch(/#app\s+\.space-setting-icon\s*\{[^}]*background:\s*var\(--accent-soft\);[^}]*color:\s*var\(--accent\);/);
    expect(ds).toMatch(/#app\s+\.space-setting\.is-danger\s+\.space-setting-icon\s*\{[^}]*background:\s*var\(--danger-soft\);[^}]*color:\s*var\(--danger\);/);
    for (const legacy of ['#617fca', '#c45271', '#bf5b48', '#527e70', '#8766af', '#a06f33', '#697b8b']) {
      expect(ds).not.toContain(legacy);
    }
  });

  it('binds numeric password page and system chrome to active theme tokens', () => {
    const numeric = read('src/numeric-password.css');
    const chrome = read('src/system-chrome.css');
    expect(numeric).toContain('--numeric-page: var(--paper);');
    expect(numeric).toContain('--numeric-key: var(--surface-raised);');
    expect(numeric).toContain('--numeric-dot: var(--accent);');
    expect(numeric).not.toContain('#edf0f4');
    expect(numeric).not.toContain('#1c2028');
    expect(chrome).not.toContain('#edf0f4');
    expect(chrome).not.toContain('#1c2028');
  });

  it('keeps notice rail above modals, avoids backdrop-filter transitions, and unifies 680px desktop rail', () => {
    const tokens = read('src/design-tokens.css');
    const noticeRail = read('src/notice-rail.css');
    const interactions = read('src/chat-interactions.css');
    const ds = read('src/design-system.css');
    const desktopPolish = read('src/desktop-polish.css');

    const zNotice = Number(tokens.match(/--z-notice:\s*(\d+)/)?.[1]);
    expect(zNotice).toBeGreaterThanOrEqual(400);
    expect(noticeRail).toContain('z-index:var(--z-notice, 400)');

    expect(interactions).not.toMatch(/transition:[^;]*backdrop-filter/);
    expect(ds).not.toMatch(/\.message-actions-backdrop\.is-visible\s*\{[^}]*blur\(/);

    expect(desktopPolish).toContain('--desktop-content-width:680px;');
  });
});
