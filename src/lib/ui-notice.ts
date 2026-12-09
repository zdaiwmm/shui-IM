/** Shared controls report transient feedback through the app's existing toast. */
export function uiNotice(root:HTMLElement,message:string):void {
  if(message)root.dispatchEvent(new CustomEvent('quiet-room:notice',{bubbles:true,detail:message}));
}

/** Preserve visible inline form errors while mirroring alerts to the notice rail;
 *  sr-only anchors (such as the numeric keypad) continue to delegate solely to toast. */
export function mountSubmissionFeedback(root: HTMLElement): () => void {
  const reported = new WeakMap<HTMLElement, string>();
  const clearFormErrors = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
    const scope = target.form ?? target.closest('section, form');
    if (!scope || !root.contains(scope)) return;
    scope.querySelectorAll<HTMLElement>('.form-error[role="alert"]:not(.sr-only), .archive-inline-error').forEach(anchor => {
      if (anchor.textContent) { anchor.textContent = ''; reported.delete(anchor); }
    });
  };
  root.addEventListener('input', clearFormErrors, true);
  const observer = new MutationObserver(records => {
    const candidates = new Set<HTMLElement>();
    for (const record of records) {
      const target = record.target instanceof HTMLElement ? record.target : record.target.parentElement;
      const anchor = target?.closest<HTMLElement>('.form-error[role="alert"], .archive-inline-error');
      if (anchor) candidates.add(anchor);
      for (const node of record.addedNodes) if (node instanceof HTMLElement) {
        if (node.matches('.form-error[role="alert"], .archive-inline-error')) candidates.add(node);
        node.querySelectorAll<HTMLElement>('.form-error[role="alert"], .archive-inline-error').forEach(item => candidates.add(item));
      }
    }
    for (const anchor of candidates) {
      if (!root.contains(anchor) || anchor.closest('[inert], .local-page-outgoing, .page-transition-outgoing')) continue;
      const message = anchor.textContent?.trim() ?? '';
      if (!message) { reported.delete(anchor); continue; }
      if (anchor.classList.contains('sr-only')) {
        anchor.textContent = '';
        reported.delete(anchor);
        uiNotice(root, message);
      } else if (reported.get(anchor) !== message) {
        reported.set(anchor, message);
        uiNotice(root, message);
      }
    }
  });
  observer.observe(root, {subtree:true,childList:true,characterData:true});
  return () => { observer.disconnect(); root.removeEventListener('input', clearFormErrors, true); };
}
