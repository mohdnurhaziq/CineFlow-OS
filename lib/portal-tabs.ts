import { studioPath } from "@/lib/domain-name";

export type PortalTab = "overview" | "projects" | "bookings" | "invoices" | "proposals";

const NAMED: PortalTab[] = ["overview", "projects", "bookings", "invoices", "proposals"];

/** Which part of the client portal an address shows (`tab` is its ?tab=), or null outside the portal's own pages. */
export function currentPortalTab(tenantSlug: string, pathname: string, tab: string | null): PortalTab | null {
  if (pathname.startsWith(studioPath(tenantSlug, "/account/invoices"))) return "invoices";
  if (pathname !== studioPath(tenantSlug, "/account")) return null;
  if (!tab) return "overview";
  return NAMED.find((name) => name === tab) ?? null;
}
