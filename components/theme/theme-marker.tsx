import type { ThemeChoice } from "@/lib/theme/choice";

/**
 * Says which theme the page it sits in takes. app/theme.css reads these from <html> with :has(), so
 * the first paint is right without scripts, and moving between pages switches by itself.
 * `user`: the person's own choice. `site`: the studio's website theme. `lock`: always dark.
 */
export function ThemeMarker({ user, site, lock }: { user?: ThemeChoice; site?: "dark" | "light"; lock?: true }) {
  return <span hidden data-theme-user={user} data-theme-site={site} data-theme-lock={lock ? "" : undefined} />;
}
