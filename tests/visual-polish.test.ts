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

describe('chat media visual polish batch 2 contracts', () => {
  const video = read('src/link-video.css');
  const preview = read('src/link-preview.css');
  const post = read('src/x-post-card.css');
  const reader = read('src/x-article-reader.css');
  const memes = read('src/memes.css');
  const voice = read('src/voice-messages.css');
  const system = read('src/design-system.css');
  const border = 'border: 1px solid var(--line-subtle)';
  const control = 'border-radius: var(--radius-control)';
  const sheet = 'border-radius: var(--radius-sheet) var(--radius-sheet) 0 0';
  const overlay = 'background: var(--surface-overlay)';
  const surface = 'background: var(--surface)';
  const shadow = 'box-shadow: var(--shadow)';
  const smallShadow = 'box-shadow: var(--shadow-sm)';

  // Match declarations on the named selector, including shared and repeated rules.
  function check(css: string, selector: string, ...expected: string[]) {
    const declarations = new Set<string>();
    for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const names = selectors!.replace(/\/\*[\s\S]*?\*\//g, '').trim().split(/,\s*(?![^()]*\))/);
      if (names.includes(selector)) {
        for (const decl of body!.trim().split(';')) declarations.add(decl.trim().replace(/:\s*/, ': '));
      }
    }
    for (const decl of expected) expect(declarations, selector).toContain(decl);
  }

  it('separates the video sheet, menu, secondary action and media badges', () => {
    check(video, '.link-video-sheet', 'background: var(--scrim)');
    check(video, '#app .link-video-panel.confirm-dialog', sheet, overlay, shadow);
    check(video, '.link-video-panel footer', 'border-top: 1px solid var(--line-subtle)');
    check(video, '#app .link-video-panel footer > .secondary-button', surface, border, 'color: var(--ink)');
    check(video, '.link-video-batch-row', 'border-bottom: 1px solid var(--line-subtle)');
    check(video, '.link-video-menu', overlay, border, control, shadow);
    for (const selector of ['.local-video-lock', '.link-video-more']) {
      check(video, selector, 'background: oklch(16% .01 280 / .78)');
    }
    check(video, '.link-video-more', 'width: 44px', 'height: 44px');
    check(video, '.link-video-card-footer .link-video-more', 'position: static', 'flex: none', 'background: transparent', 'color: var(--ink)');
    check(video, '.link-video-menu button', 'min-height: 44px');
    check(video, '#app .link-video-resume[data-phase="waiting"] .link-task-progress', 'animation: none');
    check(video, '#app .link-video-panel footer > button', control);
    for (const name of ['text', 'clear', 'conflict', 'warning']) check(video, '.link-video-' + name, 'border-radius: var(--radius-sm)');
    expect(video).not.toMatch(/#18231cdd|#0003/);
  });

  it('scales video text and keeps iOS URL inputs at 16px', () => {
    const sizes = {
      '1.25rem': ['#app .link-video-panel.confirm-dialog h2'],
      '1rem': ['.link-video-empty strong'],
      '0.875rem': ['#app .link-video-panel footer > button', '.link-video-batch > strong', '.link-video-result strong'],
      '0.8125rem': ['.link-video-text', '.link-video-clear', '.link-video-section', '.link-video-batch-row strong', '.link-video-conflict', '.link-video-warning'],
      '0.75rem': ['#app .link-video-footer-note', '#app .link-video-note', '.link-video-choice-info strong', '.link-video-choice-info small', '#app .link-video-selection', '.link-video-batch-row small', '#app .link-video-result p'],
      '0.6875rem': ['.link-video-check'],
      '16px': ['#app .link-video-field input', '.link-video-field input'],
    };
    for (const [size, selectors] of Object.entries(sizes)) {
      for (const selector of selectors) check(video, selector, 'font-size: ' + size);
    }
    check(video, '#app .link-video-panel.confirm-dialog h2', 'line-height: 1.4');
    expect(video.replace(/(?:#app )?\.link-video-field input\s*\{[^}]*\}/g, '')).not.toMatch(/font-size:\s*[\d.]+px/);
  });

  it('tints link previews and only shimmers while loading with motion enabled', () => {
    const loading = '#app .link-preview-draft[data-state=loading]';
    check(preview, '#app .message-link-preview', control, 'background: color-mix(in oklch, currentColor 7%, transparent)', 'border: 1px solid color-mix(in oklch, currentColor 13%, transparent)');
    check(preview, '#app .link-preview-draft', control, 'background: color-mix(in oklch, var(--accent) 8%, transparent)', 'border: 1px solid color-mix(in oklch, var(--accent) 16%, transparent)');
    check(preview, loading, 'background-size: 200% 100%', 'animation: link-preview-shimmer 1.6s ease-in-out infinite',
      'background-image: linear-gradient(90deg, transparent 0%, color-mix(in oklch, var(--accent) 12%, transparent) 50%, transparent 100%)');
    expect(preview).toMatch(/@keyframes link-preview-shimmer\s*\{\s*0%\s*\{\s*background-position: 150% 0;\s*\}\s*100%\s*\{\s*background-position: -150% 0;/);
    const reduced = preview.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([^{}]*\{[^}]*\})/)?.[1] ?? '';
    check(reduced, loading, 'animation: none', 'background-image: none');
    const forced = preview.split('@media (forced-colors: active)')[1] ?? '';
    for (const selector of ['#app .message-link-preview', '#app .link-preview-draft']) check(forced, selector, 'border: 1px solid CanvasText');
  });

  it('keeps X media badges readable and control circles inside the original targets', () => {
    const [normal, forced = ''] = post.split('@media (forced-colors: active)');
    const buttons = '#app :is(.x-post-fullscreen, .youtube-stop, .x-post-edge)';
    for (const name of ['page', 'duration']) {
      const selector = '#app .x-post-' + name;
      check(normal!, selector, 'position: absolute', 'z-index: 1', 'padding: 2px 7px', 'border-radius: var(--radius-pill)', 'background: oklch(16% .01 280 / .74)', 'color: #fff', 'font-size: .6875rem', 'font-variant-numeric: tabular-nums', 'line-height: 1.25', 'text-shadow: none', 'pointer-events: none');
      check(forced, selector, 'background: Canvas', 'color: CanvasText');
    }
    for (const name of ['article-cover', 'track']) check(post, '#app .x-post-' + name, control);
    for (const selector of ['#app .x-post-fullscreen', '#app .youtube-stop', '#app .x-post-edge', '#app .x-post-play']) {
      check(post, selector, 'width: 44px', 'height: 44px', 'position: absolute');
      check(forced, selector, 'background: ButtonFace', 'color: ButtonText');
    }
    check(post, '#app .x-post-fullscreen', 'top: 0', 'right: 0');
    check(post, '#app .youtube-stop', 'top: 0', 'left: 0');
    check(post, '#app .x-post-edge', 'top: calc(50% - 22px)');
    check(post, '#app .x-post-play', 'background: oklch(16% .01 280 / .78)', 'border: 1px solid oklch(100% 0 0 / .22)', 'box-shadow: 0 4px 14px oklch(0% 0 0 / .32)');
    check(post, buttons, 'isolation: isolate');
    check(post, buttons + '::before', "content: ''", 'position: absolute', 'width: 32px', 'height: 32px', 'border-radius: 50%', 'background: oklch(16% .01 280 / .66)', 'z-index: -1', 'pointer-events: none');
    check(forced, buttons + '::before', 'display: none');
  });

  it('uses the themed article sheet on narrow and wide screens', () => {
    check(reader, '#app > .x-article-reader', 'background: var(--scrim)');
    check(reader, '.x-article-reader-panel', sheet, shadow);
    check(reader, '.x-article-reader-header', 'background: var(--surface-raised)');
    check(reader.split('@media (min-width: 760px)')[1] ?? '', '.x-article-reader-panel', 'border-radius: var(--radius-sheet)');
    expect(reader).not.toContain('#14101959');
  });

  it('places the scrollable sticker card above a transparent scrim in both contrast modes', () => {
    const [base, contrast = ''] = memes.split('@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)');
    check(base!, '.meme-preview', 'position: fixed', 'inset: 0', 'place-items: center', 'background: var(--scrim)');
    check(base!, '.meme-preview-body', 'width: min(320px, 100%)', 'max-height: calc(100dvh - 40px)', 'overflow-y: auto', 'padding: 20px 16px 16px', border, 'border-radius: var(--radius-surface)', overlay, shadow, 'box-sizing: border-box');
    check(base!, '.meme-preview-actions', 'margin-top: 14px', 'overflow: hidden');
    check(memes, '.meme-preview-actions button + button', 'border-top: 1px solid var(--line-subtle)', 'color: var(--accent)');
    for (const selector of ['.meme-preview-actions', '.meme-preview-close', '.meme-open-search', '.meme-search', '.meme-tabs [role="tablist"]', '.meme-collapse']) {
      check(base!, selector, border, control, surface, 'box-shadow: none');
      check(contrast, selector, 'background: var(--paper-pure)');
    }
    check(contrast, '.meme-preview-body', 'background: var(--paper-pure)');
    expect(contrast).not.toMatch(/\.meme-preview\s*[,\{]/);
    check(system, '#app .meme-panel', 'border-radius: var(--radius-surface)');
    expect(system).toMatch(/#app :is\([^)]*\.meme-preview-actions[^)]*\)\s*\{\s*border-radius: var\(--radius-control\)/);
  });

  it('uses theme tokens and scalable labels throughout the meme panel', () => {
    expect(memes).not.toMatch(/--glass|255\s*\/|backdrop-filter/);
    check(memes, '.meme-panel', border, 'border-bottom: 0', sheet, 'background: var(--surface-raised)', shadow);
    check(memes, '.meme-shortcut-float', border, control, overlay, shadow);
    check(memes, '.meme-pack-shortcuts button[aria-pressed="true"]', 'background: var(--accent-soft)', 'color: var(--accent)');
    for (const selector of ['.meme-tile:active', '.emoji-tile:active']) check(memes, selector, surface);
    check(memes, '.meme-tabs [aria-selected="true"]', 'color: var(--ink)', 'background: var(--surface-raised)', smallShadow, 'font-weight: 600');
    check(memes, '.meme-pack-add', border, control, surface, 'color: var(--accent) !important');
    check(memes, '.meme-pack-result', 'border-bottom: 1px solid var(--line-subtle)');
    for (const selector of ['.meme-tile img', '.meme-tile.is-error::after', '.meme-status', '.meme-source', '.meme-pack-progress']) check(memes, selector, 'font-size: 0.75rem');
    check(memes, '.meme-panel h3', 'font-size: 0.8125rem');
    check(memes, '.meme-search input', 'font-size: 16px');
    check(read('src/composer-panels.css'), '#app .meme-pack-add', 'font-size: 0.875rem');
  });

  it('keeps recorder surfaces, orb shadows and timeline in sync with the theme', () => {
    expect(voice).not.toMatch(/--glass|255\s*\//);
    for (const name of ['recording-bar', 'cancel-bar', 'toggle', 'discard', 'lock-guide', 'recording-hint']) {
      check(voice, '.voice-' + name, overlay, border, smallShadow);
    }
    check(system, '#app :is(.voice-lock-guide, .voice-recording-bar, .voice-cancel-bar, .voice-discard, .voice-toggle)', overlay, 'border-color: var(--line-subtle)', smallShadow);
    for (const name of ['recording-bar', 'cancel-bar']) check(voice, '.voice-' + name, 'border-radius: 28px');
    for (const name of ['hold-orb', 'send', 'cancel-orb']) check(voice, '.voice-' + name, 'box-shadow: 0 6px 18px color-mix(in oklch, var(--action-surface) 38%, transparent)');
    check(voice, '.voice-recorder[data-hold-action="cancel"] :is(.voice-hold-orb, .voice-cancel-orb)', 'box-shadow: 0 6px 18px color-mix(in oklch, var(--danger-fill) 38%, transparent)');
    check(voice, '.voice-preview::before', 'background: var(--action-surface)');
    check(voice, '.voice-draft-timeline', 'box-shadow: inset 0 0 0 1px color-mix(in oklch, var(--accent) 22%, transparent)');
    check(voice, '.voice-recorder .voice-trim-handle', 'width: 44px', 'height: 44px');
    const inline = '.voice-recorder:not([data-fullscreen="true"]) ';
    check(voice, inline + '.voice-recording-time', 'font-size: 0.8125rem');
    check(voice, inline + '.voice-slide-hint', 'font-size: 0.75rem');
    check(system, "#app .voice-recorder:not([data-fullscreen='true']) :is(.voice-hold-orb, .voice-cancel-orb)", 'width: 72px', 'height: 72px');
    check(voice, inline + '.voice-toggle', 'width: 44px', 'height: 44px');
    check(voice, '.voice-recorder:is([data-state="paused"], [data-state="processing"], [data-state="sending"]) .voice-send', 'width: 44px', 'height: 44px');
    const contrast = voice.split('@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)')[1] ?? '';
    check(contrast, '#app .voice-recorder :is(.voice-recording-bar, .voice-cancel-bar, .voice-discard, .voice-toggle)', 'border-color: var(--line-strong)');
  });
});
