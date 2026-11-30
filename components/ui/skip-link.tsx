"use client";

/**
 * "Skip to main content": the first stop in a top bar, seen only when a keyboard reaches it. It goes
 * to the page's main area, or to whatever follows the bar on a page without one, so pages need no
 * id of their own.
 */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-amber-500 focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-amber-400"
      onClick={(event) => {
        const header = event.currentTarget.closest("header");
        const target = document.querySelector<HTMLElement>("main") ?? (header?.nextElementSibling as HTMLElement | null);
        if (!target) return;
        event.preventDefault();
        target.setAttribute("tabindex", "-1");
        target.style.outline = "none";
        // Below the bar, which stays at the top of the window.
        target.style.scrollMarginTop = `${header?.offsetHeight ?? 0}px`;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      }}
    >
      Skip to main content
    </a>
  );
}
