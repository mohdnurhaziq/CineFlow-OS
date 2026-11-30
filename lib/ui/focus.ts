/**
 * The outline a keyboard user sees on a link or button in a top bar. An outline rather than a ring:
 * a ring is drawn as a shadow, which a button's own shadow replaces. Its colour is a theme colour
 * that stands out on both the dark and the light page. Never add `outline-none` beside it: that
 * switches the outline's line style off.
 */
export const FOCUS_OUTLINE = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-amber-400";

/**
 * The same, for a shared button (buttonVariants) in a top bar, in place of its own paler ring.
 * Join them with cn(), so these win.
 */
export const FOCUS_OUTLINE_OVER_BUTTON = `focus-visible:outline-solid focus-visible:ring-0 focus-visible:ring-offset-0 ${FOCUS_OUTLINE}`;
