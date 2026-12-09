type Tab = 'images' | 'files';
type Select = (value: Tab) => void;
type Handle = { dispose(): void };
type Control<T> = Handle & { update(options: T): void };

type Labels = { images: string; files: string; group: string };
type Action = { id: string; label: string; icon: 'back' | 'previous' | 'next' | 'close'; disabled?: boolean; onClick(): void };
type Upload = { label: string; mediaLabel: string; fileLabel: string; disabled: boolean; onMedia(): void; onFile(): void };

export function mountGalleryTabs(track: HTMLElement, value: Tab, labels: Labels, onSelect: Select): Handle & { update(value: Tab, onSelect?: Select): void };
export function mountGalleryAction(host: HTMLElement, options: Action): Control<Action>;
export function mountGalleryButton(button: HTMLButtonElement): Handle;
export function mountGalleryUpload(host: HTMLElement, options: Upload): Control<Upload>;
