/**
 * Setting the selection from code never scrolls, so after an edit the caret can sit past the edge of
 * a scrolling editor (the end of a long paste, typing at the bottom). How far to scroll to show it:
 * positive is down, negative up, zero when it is already inside.
 */
export function scrollDelta(caret: { top: number; bottom: number }, box: { top: number; bottom: number }, pad = 8): number {
  if (caret.bottom > box.bottom - pad) return caret.bottom - box.bottom + pad;
  if (caret.top < box.top + pad) return caret.top - box.top - pad;
  return 0;
}

/** The nearest ancestor of `el` (inside `stop`) that scrolls. */
export function scrollerOf(el: HTMLElement, stop: HTMLElement): HTMLElement | null {
  for (let n: HTMLElement | null = el.parentElement; n; n = n === stop ? null : n.parentElement) {
    const y = getComputedStyle(n).overflowY;
    if ((y === "auto" || y === "scroll") && n.scrollHeight > n.clientHeight) return n;
    if (n === stop) break;
  }
  return null;
}
