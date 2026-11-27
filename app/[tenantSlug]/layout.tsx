import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ThemeMarker } from "@/components/theme/theme-marker";
import { siteThemeFrom, themeColor } from "@/lib/theme/choice";
import { ThemeChoiceProvider } from "@/components/theme/area-theme-marker";
import { themeChoiceOfRequest } from "@/lib/theme/server";

export async function generateViewport({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const studio = await db.tenant.findUnique({ where: { slug: tenantSlug }, select: { siteTheme: true } });
  return { themeColor: themeColor(siteThemeFrom(studio?.siteTheme)) };
}

/**
 * Refuses an address with no studio. It has to happen here, above this folder's loading.tsx: once
 * that loading screen has been sent, the response is already "200 OK" and a page's own notFound()
 * can no longer say "404". Whether a closed studio's page shows is still each page's decision.
 */
export default async function TenantLayout({ children, params }: { children: React.ReactNode; params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const studio = await db.tenant.findUnique({ where: { slug: tenantSlug }, select: { id: true, siteTheme: true } });
  if (!studio) notFound();
  return (
    <ThemeChoiceProvider choice={await themeChoiceOfRequest()}>
      <ThemeMarker site={siteThemeFrom(studio.siteTheme)} />
      {children}
    </ThemeChoiceProvider>
  );
}
