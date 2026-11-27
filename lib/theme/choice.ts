/**
 * Which theme a page takes. Plain module (no server-only imports), so layouts, the switch and the
 * loading screen share it. app/theme.css applies what the markers (components/theme) say.
 */
import { sessionCookieFor } from "@/lib/auth/cookie-name";

export type ThemeChoice = "dark" | "light" | "system";

/** The person's own choice, kept in the browser. */
export const THEME_COOKIE = "cineflow_theme";

/** The cookie's value as a choice: anything unknown, or nothing, is dark. */
export function themeChoiceFrom(value: string | null | undefined): ThemeChoice {
  return value === "light" || value === "system" ? value : "dark";
}

/** The studio's saved website theme ("DARK" or "LIGHT"). */
export function siteThemeFrom(value: string | null | undefined): "dark" | "light" {
  return value === "LIGHT" ? "light" : "dark";
}

const BAR = { dark: "#09090b", light: "#f4f4f5" } as const; // the page colour of each theme

/** The phone browser's bar colour for a theme. */
export function themeColor(theme: ThemeChoice): string | { media: string; color: string }[] {
  if (theme !== "system") return BAR[theme];
  return [
    { media: "(prefers-color-scheme: light)", color: BAR.light },
    { media: "(prefers-color-scheme: dark)", color: BAR.dark },
  ];
}

/** Is this address in the admin or the client portal, which take the person's own theme? */
export function isPersonalArea(pathname: string): boolean {
  // "/admin" or "/<studio>/admin": with studio subdomains the studio isn't in the path.
  return /^\/(?:[^/]+\/)?(?:admin|account)(?:\/|$)/.test(pathname);
}

/**
 * The `document.cookie` line that keeps a choice for a year. It goes where the sign-in cookie goes:
 * one for the platform and every studio subdomain, its own on a studio's own domain.
 */
export function themeCookieString(choice: ThemeChoice, host: string, secure = false): string {
  const { domain } = sessionCookieFor(host);
  return `${THEME_COOKIE}=${choice}; path=/; max-age=31536000; samesite=lax${domain ? `; domain=${domain}` : ""}${secure ? "; secure" : ""}`;
}
