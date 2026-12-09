/** @jsxRuntime automatic */
// The imported MIT controls are maintained in upstream/. See NOTICE.md for local adaptations.
import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
import { GlassTabs } from './upstream/glass-tabs';
import { GlassButton } from './upstream/glass-button';
import { GlassLayer } from './upstream/glass-layer';
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuTrigger } from './upstream/glass-dropdown-menu';
import { disposeGalleryGlassEngines } from './upstream/engine';
import './controls.css';

let mountCount = 0;

function mount(host, draw, portal = false) {
  const container = portal ? document.createDocumentFragment() : host;
  const root = createRoot(container);
  let active = true;
  mountCount++;
  host.dataset.galleryGlass = '';
  function update(...args) {
    if (!active) return;
    const content = draw(...args);
    flushSync(() => root.render(portal ? createPortal(content, host) : content));
  }
  return {
    update,
    dispose() {
      if (!active) return;
      active = false;
      root.unmount();
      delete host.dataset.galleryGlass;
      if (--mountCount === 0) disposeGalleryGlassEngines();
    },
  };
}

const paths = {
  back: 'm15 5-7 7 7 7', previous: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12 M18 6 6 18', plus: 'M12 5v14 M5 12h14',
  media: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M15.5 8h.01',
  file: 'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 16h6',
};

function Icon({ name }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function mountGalleryTabs(track, initialTab, labels, onSelect) {
  track.removeAttribute('role');
  track.removeAttribute('aria-label');
  const options = ['images', 'files'].map(value => ({
    value,
    label: labels[value],
    count: <span className="gallery-tab-count" data-gallery-count={value} aria-hidden="true" hidden />,
  }));
  const control = mount(track, (value, nextSelect) => {
    if (nextSelect) onSelect = nextSelect;
    return <GlassTabs value={value} options={options} aria-label={labels.group} panelId="gallery-grid"
      className="qr-gallery-track" highlightClassName="qr-gallery-highlight" onValueChange={onSelect} />;
  });
  // Preserve the product tablist keyboard contract even when UI SDK changes
  // its radio-group defaults (wrap and Home/End).
  function selectWithKeyboard(event) {
    const from = event.target instanceof Element ? event.target.closest('button.gallery-tab') : null;
    if (!from || !track.contains(from) || from.disabled) return;
    let next;
    if (event.key === 'Home') next = 'images';
    else if (event.key === 'End') next = 'files';
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = from.id === 'gallery-tab-images' ? 'files' : 'images';
    else return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(next);
    track.querySelector('#gallery-tab-' + next)?.focus({ preventScroll:true });
  }
  track.addEventListener('keydown', selectWithKeyboard, true);
  control.update(initialTab);
  return {
    update: control.update,
    dispose() {
      track.removeEventListener('keydown', selectWithKeyboard, true);
      control.dispose();
    },
  };
}

export function mountGalleryAction(host, initial) {
  const control = mount(host, ({ id, label, icon, onClick, disabled }) =>
    <GlassButton id={id} className="qr-gallery-action" aria-label={label} title={label} disabled={disabled} onClick={onClick}><Icon name={icon} /></GlassButton>);
  control.update(initial);
  return control;
}

export function mountGalleryButton(button) {
  if (!button.hasAttribute('data-glass-host')) button.setAttribute('data-glass-host', '');
  const control = mount(button, () => <GlassLayer />, true);
  control.update();
  return { dispose() { control.dispose(); button.removeAttribute('data-glass-host'); } };
}

export function mountGalleryUpload(host, initial) {
  const control = mount(host, ({ disabled, label, mediaLabel, fileLabel, onMedia, onFile }) =>
    <GlassDropdownMenu over="edge">
      <GlassDropdownMenuTrigger id="open-gallery-image-picker" className="qr-gallery-action" disabled={disabled} aria-label={label} title={label}><Icon name="plus" /></GlassDropdownMenuTrigger>
      <GlassDropdownMenuContent className="qr-gallery-menu" data-gallery-glass="" align="end">
        <GlassDropdownMenuItem onSelect={onMedia}><Icon name="media" />{mediaLabel}</GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={onFile}><Icon name="file" />{fileLabel}</GlassDropdownMenuItem>
      </GlassDropdownMenuContent>
    </GlassDropdownMenu>);
  control.update(initial);
  return control;
}
