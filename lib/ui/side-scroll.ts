/** Sums for a row that scrolls sideways, such as the admin menu on a phone. */

/**
 * Where to scroll so the item is in view: unchanged if all of it already is, else near the middle.
 * `fade` is how far in from an edge the row is faded, where there is more beyond that edge; an item
 * under a fade isn't in view.
 */
export function scrollLeftToShow(row: { itemLeft: number; itemWidth: number; viewWidth: number; scrollLeft: number; scrollWidth: number; fade?: number }): number {
  const { itemLeft, itemWidth, viewWidth, scrollLeft, scrollWidth, fade = 0 } = row;
  const hidden = moreToScroll({ scrollLeft, viewWidth, scrollWidth });
  const from = scrollLeft + (hidden.before ? fade : 0);
  const to = scrollLeft + viewWidth - (hidden.after ? fade : 0);
  if (itemLeft >= from && itemLeft + itemWidth <= to) return scrollLeft;
  const centred = itemLeft - (viewWidth - itemWidth) / 2;
  return Math.max(0, Math.min(centred, scrollWidth - viewWidth));
}

/** Scrolls a row to show one of its items. Set on the row itself: scrollIntoView would move the whole page too. */
export function bringIntoView(row: HTMLElement, item: HTMLElement, fade = 0): void {
  // The row must be the item's offset parent (give it `relative`), so offsetLeft counts from the row.
  row.scrollLeft = scrollLeftToShow({ itemLeft: item.offsetLeft, itemWidth: item.offsetWidth, viewWidth: row.clientWidth, scrollLeft: row.scrollLeft, scrollWidth: row.scrollWidth, fade });
}

/**
 * For a swiping row's onFocus. Moving by keyboard, the browser leaves a partly hidden item where it
 * is, so its outline is cut off. Not for a pointer press, which would move the item from under the
 * pointer; nor for something outside the row, such as a dropdown's item, whose focus events also
 * reach React's handler although it is drawn elsewhere.
 */
export function showFocusedItem(row: HTMLElement, item: HTMLElement, fade = 0): void {
  if (item.parentElement === row && item.matches(":focus-visible")) bringIntoView(row, item, fade);
}

/** Whether part of the row is hidden before or after what shows (within a pixel, for zoomed screens). */
export function moreToScroll(row: { scrollLeft: number; viewWidth: number; scrollWidth: number }): { before: boolean; after: boolean } {
  return { before: row.scrollLeft > 1, after: row.scrollLeft + row.viewWidth < row.scrollWidth - 1 };
}
