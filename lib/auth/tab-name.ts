import { getCurrentUser } from "@/lib/auth/session";
import { studioAdminName } from "@/lib/labels";

/**
 * The browser tab's name for the studio's staff side, as the person looking calls it: "… Studio
 * Admin" for the owner (and the platform), "… Studio Team" for a team member. Signed out, the page
 * itself refuses, so the usual name stays.
 */
export async function staffTabName(studio?: string | null): Promise<string> {
  const user = await getCurrentUser();
  return studioAdminName(studio, !user || user.role === "STUDIO_OWNER" || user.role === "SUPER_ADMIN");
}
