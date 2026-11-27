import type { ThemeChoice } from "./choice";

const NO_ANIMATIONS = "*, *::before, *::after { transition: none !important; }";

/**
 * Shows a new choice at once, by setting every person's marker on the page. Colour animations are
 * off for that moment: they are meant for hovering, and with them on, text and buttons nested inside
 * each other fade one after another, leaving the page half dark and half light for a while.
 */
export function applyThemeChoice(choice: ThemeChoice, doc: Document, win: Window): void {
  const still = doc.createElement("style");
  still.textContent = NO_ANIMATIONS;
  doc.head.appendChild(still);
  doc.querySelectorAll("[data-theme-user]").forEach((marker) => marker.setAttribute("data-theme-user", choice));
  // Reading a style makes the browser work out the new colours now, while animations are still off.
  void win.getComputedStyle(doc.body).color;
  win.requestAnimationFrame(() => win.requestAnimationFrame(() => still.remove()));
}
