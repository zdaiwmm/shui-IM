import { messageLocalDay } from './chat-timeline-days';
import { uiLiteral } from './language';

/** Annotate the existing projection in place. Its order, item nodes, observers and scroll owner stay intact. */
export function createSafeGalleryLayout(grid: HTMLElement, media: boolean) {
  const days = new WeakMap<HTMLElement, { key: string; label: string }>();
  const headings = new Map<HTMLElement, HTMLHeadingElement>();
  const year = new Date().getFullYear();
  const calendarDays = new Map<string, { key: string; label: string }>();
  function register(element: HTMLElement, sentAt: string | number, pinned: boolean) {
    const date = new Date(sentAt);
    if (!Number.isFinite(date.getTime())) return;
    const key = date.toDateString();
    const day = pinned ? { key: 'pinned', label: uiLiteral('已置顶') } : calendarDays.get(key) ?? messageLocalDay(date.toISOString(), year);
    if (day && !pinned) calendarDays.set(key, day);
    if (day) days.set(element, day);
  }
  function refresh() {
    const runs: HTMLElement[][] = [];
    let lastKey: string | undefined;
    for (const element of grid.children) {
      if (!(element instanceof HTMLElement)) continue;
      const day = days.get(element);
      if (!day) continue;
      if (day.key !== lastKey) runs.push([]);
      runs[runs.length - 1]!.push(element);
      lastKey = day.key;
    }
    const anchors = new Set(runs.map(run => run[0]!));
    for (const [anchor, heading] of headings) {
      if (anchors.has(anchor)) continue;
      heading.remove();
      headings.delete(anchor);
    }
    for (const run of runs) {
      const first = run[0]!;
      let heading = headings.get(first);
      if (!heading) {
        heading = document.createElement('h2');
        heading.className = 'safe-day-heading';
        heading.textContent = days.get(first)!.label;
        headings.set(first, heading);
      }
      if (first.previousElementSibling !== heading) grid.insertBefore(heading, first);
      if (media) run.forEach((element, index) => {
        element.classList.toggle('safe-mosaic-lead', index === 0 && run.length >= 3);
        const trailing = run.length % 3;
        element.classList.toggle('safe-mosaic-pair', trailing === 2 && index >= run.length - 2);
        element.classList.toggle('safe-mosaic-wide', trailing === 1 && index === run.length - 1);
      });
    }
    const title = grid.querySelector<HTMLElement>('.safe-collection-heading');
    if (title) title.hidden = !runs.length;
  }
  return { register, refresh };
}
