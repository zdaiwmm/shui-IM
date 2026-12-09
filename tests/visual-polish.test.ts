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

describe('safe, reader, call and idle-lock visual polish batch 3 contracts', () => {
  const gallery = read('src/gallery.css');
  const reader = read('src/document-reader.css');
  const call = read('src/call.css');
  const idle = read('src/idle-lock.css');
  const system = read('src/design-system.css');
  const chrome = read('src/system-chrome.css');
  const room = read('src/room-polish.css');
  const border = 'border: 1px solid var(--line-subtle)';
  const sheet = 'border-radius: var(--radius-sheet) var(--radius-sheet) 0 0';
  const control = 'border-radius: var(--radius-control)';
  const surfaceRadius = 'border-radius: var(--radius-surface)';
  const pill = 'border-radius: var(--radius-pill)';
  const overlay = 'background: var(--surface-overlay)';
  const surface = 'background: var(--surface)';
  const shadow = 'box-shadow: var(--shadow)';
  const smallShadow = 'box-shadow: var(--shadow-sm)';
  const bottom = '--chrome-bottom-surface: var(--surface-overlay)';

  // Check the first rule with this exact selector list in the supplied CSS scope.
  function checkRule(css: string, selector: string, ...expected: string[]) {
    const rules = css.matchAll(/([^{}]+)\{([^{}]*)\}/g);
    for (const [, selectors, block] of rules) {
      const name = selectors!.replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' ');
      if (name !== selector) continue;
      const declarations = block!.split(';').map(s => s.trim().replace(/:\s*/, ': '));
      for (const value of expected) expect(declarations, selector).toContain(value);
      return;
    }
    throw new Error('Missing CSS rule for ' + selector);
  }

  it('removes legacy glass variables and cold-blue colors from the component styles', () => {
    for (const css of [gallery, reader, call, idle]) expect(css).not.toMatch(/--glass|oklch\([^)]*\b255\b/);
    for (const css of [reader, call]) expect(css).not.toContain('backdrop-filter');
  });

  it('uses opaque gallery controls and neutral, legible video badges', () => {
    checkRule(gallery, '.gallery-header > .gallery-tabs', surface, 'box-shadow: inset 0 0 0 1px var(--line-subtle)');
    checkRule(gallery, '.gallery-visibility-button', overlay, border, shadow);
    checkRule(system, '#app .gallery-visibility-button', overlay, 'border-color: var(--line-subtle)', 'color: var(--ink)', shadow);
    checkRule(gallery, '.image-viewer video:fullscreen', 'background: #141214');
    const badge = 'background: oklch(16% .01 280 / .74)';
    for (const selector of ['.video-preview > .video-play', '.video-preview > .video-download-control']) {
      checkRule(gallery, selector, badge, 'color: #fff', 'border: 1px solid oklch(100% 0 0 / .24)');
    }
    checkRule(gallery, '.video-duration', 'padding: 2px 7px', pill, badge, 'color: #fff', 'font-size: 0.75rem',
      'font-variant-numeric: tabular-nums', 'line-height: 1.35', 'pointer-events: none');
    checkRule(gallery, '.image-viewer .viewer-header .viewer-control, .viewer-video-controls .viewer-control, .viewer-motion-toggle',
      surface, 'color: var(--ink)', border, 'box-shadow: none');
  });

  it('matches photo details to system chrome and themes the destructive action', () => {
    checkRule(gallery, '.photo-details', border, 'border-bottom: 0', sheet, overlay, shadow);
    checkRule(gallery, '.photo-details section + section', 'border-top: 1px solid var(--line-subtle)');
    checkRule(system, '#app .photo-details', sheet, overlay, shadow);
    checkRule(system, '#app .photo-details.is-expanded', 'border-radius: 0');
    checkRule(chrome, 'html:has(.image-viewer .photo-details)', bottom);
    checkRule(chrome, 'html:has(.image-viewer .photo-details.is-expanded:not(.is-closing):not(.is-dragging))',
      bottom, '--chrome-top-surface: var(--surface-overlay)');
    checkRule(gallery, '.media-delete-confirm', border, surfaceRadius, overlay, shadow, 'color: var(--ink)');
    checkRule(system, '#app .media-delete-confirm', border, surfaceRadius, overlay, shadow, 'padding: 16px');
    const danger = [control, 'color: var(--danger)', 'background: var(--danger-soft)'];
    checkRule(gallery, '.media-delete-confirm button', ...danger);
    checkRule(system, '#app .media-delete-confirm button', ...danger, 'min-height: 44px', 'font-size: .875rem');
  });

  it('themes reader search, sheets, and selected reading controls', () => {
    const controls = '.reader-control, .reader-toolbar, .reader-search';
    checkRule(reader, controls, border, overlay, smallShadow);
    checkRule(reader.split('@media (prefers-reduced-transparency: reduce)')[1]!, controls, 'background: var(--paper-pure)');
    checkRule(reader, '.reader-search:focus-within', 'border-color: var(--focus)',
      'box-shadow: var(--shadow-sm), 0 0 0 1px color-mix(in oklch, var(--focus) 32%, transparent)');
    checkRule(reader, '.reader-search output', overlay, border, control, smallShadow, 'font-size: 0.8125rem');
    checkRule(reader, '.reader-directory', border);
    checkRule(reader, '.reader-directory button[aria-current="true"]', 'background: var(--accent-soft)', 'color: var(--accent)');
    checkRule(reader, '.reader-pdf-page', shadow);
    checkRule(reader, '#app .document-reader :is(.reader-directory-panel,.reader-options-panel)', overlay, sheet, shadow);
    checkRule(chrome, "html:has(.document-reader [data-presentation='sheet'])", bottom);
    checkRule(reader, '.document-reader .reader-options-content .reader-mode', control);
    checkRule(reader, '.document-reader .reader-mode [aria-pressed=true]', overlay, 'color: var(--accent)', smallShadow);
    checkRule(reader, '.document-reader .reader-zoom', control, surface);
    checkRule(reader, '.document-reader .reader-paging input', control);
  });

  it('scales reader labels and both page numbers while keeping search at 16px', () => {
    for (const selector of ['.reader-title strong', '.reader-directory button', '.reader-status']) {
      checkRule(reader, selector, 'font-size: 0.875rem');
    }
    for (const selector of ['.reader-title > span', '.reader-zoom output']) checkRule(reader, selector, 'font-size: 0.75rem');
    for (const selector of ['.reader-paging input', '.reader-paging > span']) checkRule(reader, selector, 'font-size: 1rem');
    checkRule(reader, '.reader-search input', 'font-size: 16px');
    expect(reader.match(/\bfont-size:\s*[\d.]+px/g)).toHaveLength(1);
  });

  it('uses neutral call overlays and inverts the muted and camera-off discs', () => {
    checkRule(call, '.call-video-shade', 'background: linear-gradient(to bottom, oklch(10% .006 280 / .42), transparent 38%, transparent 55%, oklch(10% .006 280 / .5))');
    checkRule(call, '.call-has-remote-video .call-identity', 'text-shadow: 0 1px 10px oklch(10% .006 280 / .44)');
    checkRule(call, '.call-local-preview', 'border: 1px solid oklch(100% 0 0 / .18)', surfaceRadius, 'background: #242124', shadow);
    checkRule(call, '.call-preview-name, .call-preview-muted', pill, 'background: oklch(16% .01 280 / .78)', 'color: #fff');
    checkRule(call, '.call-toolbar', border, surfaceRadius, 'background: var(--call-controls-surface, var(--surface-overlay))', shadow);
    checkRule(call, ".call-mic[aria-pressed='true'] .call-control-disc, .call-camera[aria-pressed='false'] .call-control-disc",
      'color: var(--call-surface)', 'background: var(--call-ink)');
    checkRule(call, '.call-control:disabled .call-control-label', 'color: var(--call-secondary)', 'opacity: .55');
    for (const selector of ['.call-playback', '.call-dismiss']) checkRule(call, selector, border, control);
    checkRule(call.split('@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)')[1]!,
      '.call-toolbar', 'border-color: var(--line-strong)');
  });

  it('pulses the incoming avatar with the theme accent and respects reduced motion', () => {
    checkRule(call, ".call-view[data-phase='incoming'] .call-avatar", 'animation: call-ringing 2.4s ease-out infinite');
    const ringing = call.split('@keyframes call-ringing')[1]!.split('@media')[0]!;
    checkRule(ringing, '0%', 'box-shadow: 0 0 0 0 color-mix(in oklch, var(--accent) 30%, transparent)');
    checkRule(ringing, '70%', 'box-shadow: 0 0 0 14px color-mix(in oklch, var(--accent) 0%, transparent)');
    checkRule(ringing, '100%', 'box-shadow: 0 0 0 0 transparent');
    checkRule(call.split('@media (prefers-reduced-motion: reduce)')[1]!, '.call-view *, .call-view *::before, .call-view *::after',
      'animation: none !important');
  });

  it('mixes both idle countdown fills against the capsule surface', () => {
    checkRule(idle, '.idle-lock-prompt', 'font-size: 0.75rem');
    checkRule(idle, '.idle-lock-capsule', 'height: 28px', border, pill, overlay, smallShadow);
    checkRule(idle, '.idle-lock-fill', 'background: color-mix(in oklch, var(--accent) 12%, var(--surface-overlay))');
    checkRule(room, '#app .idle-lock-fill', 'background: color-mix(in oklch,var(--accent) 20%,var(--surface-overlay))',
      'box-shadow: inset -1px 0 color-mix(in oklch,var(--accent) 28%,transparent)');
    checkRule(idle, '.auto-lock-options label', 'border-bottom: 1px solid var(--line-subtle)');
  });
});

describe('spaces, recovery, entry and desktop visual polish batch 4 contracts', () => {
  const components = ['spaces', 'browser-access', 'backup', 'auth-recovery', 'recovery-experience',
    'entry-experience', 'notifications', 'language-feedback', 'chat-tools', 'desktop', 'presence-circuit'];
  const css = (file: string) => read(`src/${file}.css`);
  const border = 'border: 1px solid var(--line-subtle)';
  const divider = 'border-bottom: 1px solid var(--line-subtle)';
  const overlay = 'background: var(--surface-overlay)';
  const shadow = 'box-shadow: var(--shadow)';
  const radius = 'border-radius: var(--radius-surface)';
  const control = 'border-radius: var(--radius-control)';
  const sheet = 'border-radius: var(--radius-sheet) var(--radius-sheet) 0 0';

  function rules(file: string) {
    const source = css(file).replace(/\/\*[\s\S]*?\*\//g, '');
    return Array.from(source.matchAll(/([^{}]+)\{([^{}]*)\}/g), match => ({
      selector: match[1]!.trim().replace(/\s+/g, ' '),
      declarations: match[2]!.split(';').map(d => d.trim().replace(/:\s*/, ': ')),
    }));
  }

  function check(file: string, selector: string, ...expected: string[]) {
    const blocks = rules(file).filter(rule => rule.selector === selector).map(rule => rule.declarations);
    expect(blocks, `${file}.css ${selector}`).toContainEqual(expect.arrayContaining(expected));
  }

  it('removes legacy materials and component-specific color overrides', () => {
    for (const file of components) expect(css(file), file).not.toMatch(/--glass|--material-blur/);
    for (const file of ['chat-tools', 'auth-recovery', 'recovery-experience']) expect(css(file), file).not.toContain('backdrop-filter');
    expect(css('presence-circuit')).not.toContain('255');
    expect(css('backup')).not.toContain('#0002');
    for (const rule of rules('design-system').filter(rule => rule.selector.includes('.confirm-overlay'))) {
      expect(rule.declarations.join(';')).not.toContain('#14101959');
    }
  });

  it('themes the drawer and its controls while preserving the selected row layout', () => {
    check('spaces', '.space-drawer-overlay,.space-modal-overlay,.space-context-overlay,.space-invite-overlay', 'background: var(--scrim)');
    check('spaces', '.space-context-overlay', 'background: transparent');
    check('spaces', '.space-drawer', border, 'border-radius: var(--radius-sheet)', overlay, shadow);
    check('spaces', '.space-row.is-selected', 'min-height: 128px', 'padding: 8px 0 32px');
    check('room-polish', '#app .is-space-list-page .space-row', 'padding: 16px');
    for (const selector of ['.space-settings-entry', '.space-style-choice']) check('spaces', selector, border, radius);
    check('spaces', '.space-list-heading', 'border-top: 1px solid var(--line-subtle)');
    check('spaces', '.space-style-choice[aria-checked=true]', 'border-color: color-mix(in oklch,var(--accent) 45%,var(--line-subtle))');
    for (const selector of ['.space-style-preview', '.chat-header > .spaces-entry']) {
      check('spaces', selector, border, 'border-radius: var(--radius-pill)', 'background: var(--surface)', 'box-shadow: none');
    }
    check('spaces', '.space-radio', 'border: 1px solid var(--line-strong)');
    check('spaces', '#space-name, #passkey-name', border, control);
    check('spaces', '.passkey-name-field input', control);
    check('spaces', '.passkey-purpose', 'border-block: 1px solid var(--line-subtle)');
  });

  it('keeps space dialogs, menus and the invitation sheet in sync with app and browser chrome', () => {
    for (const selector of ['.space-name-dialog', '.space-context-menu']) check('spaces', selector, border, radius, overlay, shadow);
    check('spaces', '.space-invite-sheet', border, 'border-bottom: 0', sheet, overlay, shadow);
    check('design-system', '#app :is(.space-invite-sheet, .message-info-panel, .password-operation-sheet .password-form)',
      sheet, 'padding-inline: 20px', overlay, shadow);
    check('design-system', '#app .space-context-menu, #app .gallery-actions-menu', radius);
    check('design-system', '#app .space-context-menu', overlay, 'border-color: var(--line-subtle)', shadow);
    check('system-chrome', 'html:has(#app .space-invite-overlay)', '--chrome-bottom-surface: var(--surface-overlay)');
  });

  it('themes the recovery credential, scope, tips and confirmation dialog', () => {
    check('auth-recovery', '.recovery-code-panel', border, overlay, shadow);
    check('recovery-experience', '.recovery-scope-option', border, radius, 'background: var(--surface)');
    check('recovery-experience', '.recovery-scope-option:has(input:checked)',
      'border-color: color-mix(in oklch, var(--accent) 34%, var(--line-subtle))',
      'background-color: color-mix(in oklch, var(--accent-soft) 42%, var(--surface))');
    check('recovery-experience', '.chat-header .icon-button.recovery-shield.needs-preparation, .recovery-shield.needs-preparation',
      'border-color: color-mix(in oklch, var(--danger) 38%, var(--line-subtle))');
    check('recovery-experience', '.recovery-menu-tip', border, control, overlay, shadow);
    check('recovery-experience', '.confirm-dialog', border, radius, overlay, shadow);
    check('recovery-experience', '.confirm-overlay', 'background: var(--scrim)');
    check('design-system', '#app .confirm-overlay:not(.password-page)', 'background: var(--scrim)');
  });

  it('aligns backup settings, inputs and privacy sheet with the theme', () => {
    for (const selector of ['.backup-settings-group', '.backup-option']) check('backup', selector, border, radius);
    check('backup', '.backup-setting + .backup-setting', 'border-top: 1px solid var(--line-subtle)');
    check('backup', '.backup-page input', control);
    check('backup', '.local-recovery-code', border, control);
    check('backup', '.history-restore-counts > div', divider);
    check('backup', '.backup-toggle span', 'box-shadow: var(--shadow-sm)');
    check('backup', '.recovery-code-panel.backup-privacy-panel', sheet);
    check('design-system', '#app .recovery-code-panel.backup-privacy-panel', sheet);
  });

  it('themes the duration sheet, notification settings and fault notice', () => {
    check('entry-experience', '#app .auto-lock-duration-panel', sheet, overlay, shadow);
    check('entry-experience', '.entry-recovery-space', control);
    check('entry-experience', '#app .privacy-settings-page h1', 'font-size: 1.625rem');
    check('notifications', '.notification-capability', border, radius, 'background: var(--surface-raised)');
    for (const selector of ['.notification-row', '.notification-copy-entry']) check('notifications', selector, divider);
    check('notifications', '.notification-copy-text', 'font-size: 4.05797101cqw', 'line-height: 4.92753623cqw');
    check('language-feedback', '.fault-notice', border, control, overlay, shadow, 'font: 0.875rem/1.4 var(--font-ui)');
  });

  it('preserves composer styling and themes desktop dividers and idle presence', () => {
    check('chat-tools', '.chat-tools > button > span', border, radius, 'background: var(--surface-raised)', 'box-shadow: none');
    check('chat-tools', '.chat-tools > button:is(:hover, :focus, :focus-visible, :active) > span', 'border-color: var(--line-subtle)');
    check('chat-tools', '.chat-tools > button:active:not(:disabled) > span', 'background-color: var(--surface)');
    check('chat-tools', '#open-chat-tools', 'border-color: var(--line-subtle)');
    check('composer-panels', '#app .chat-tools > button > span', 'background: var(--composer-tool-surface)');
    const workspace = "#app[data-desktop-workspace='true']";
    check('desktop', workspace + ' > .desktop-sidebar', 'border-right: 1px solid var(--line-subtle)');
    check('desktop', '.desktop-sidebar .space-row', control);
    check('desktop', workspace + ' .composer > .meme-panel', divider, radius);
    check('desktop', workspace + ' .chat-header', divider);
    check('presence-circuit', '.presence-circuit', '--circuit-idle: oklch(72% .006 280)');
    check('presence-circuit', ':root[data-color-scheme="dark"] .presence-circuit', '--circuit-idle: oklch(74% .006 280)');
  });

  it('limits pixel font sizes to the specified 16px form controls, including font shorthands', () => {
    const fixedInputs: Record<string, string[]> = {
      spaces: ['#space-name, #passkey-name', '.passkey-name-field input'],
      'browser-access': [],
      backup: ['.history-restore-input textarea'],
      'entry-experience': ['.chamber-import-grid input', '.chamber-mnemonic-check input, #chamber-history-scope'],
      notifications: ['.notification-copy-field input, .notification-copy-field textarea'],
      'language-feedback': ['.feedback-form input,.feedback-form textarea'],
      desktop: [],
    };
    for (const [file, selectors] of Object.entries(fixedInputs)) {
      const actual = rules(file).flatMap(({ selector, declarations }) =>
        declarations.filter(d => /^font(?:-size)?:.*[\d.]px\b/.test(d)).map(d => [selector, d]));
      const declaration = file === 'backup' ? 'font: 16px/1.5 var(--font-mono)' : 'font-size: 16px';
      expect(actual, file).toEqual(selectors.map(selector => [selector, declaration]));
    }
  });
});
