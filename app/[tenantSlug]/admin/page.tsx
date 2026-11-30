import { PageShell } from "@/components/ui/page";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { dashboardSectionsFor, loadStudioAnalytics } from "@/lib/analytics/studio-analytics";
import { getCurrentUser } from "@/lib/auth/session";
import { OneLoginInvite } from "@/components/auth/one-login-invite";
import { levelAtLeast } from "@/lib/auth/access";
import { adminPageAccess } from "@/lib/auth/admin-page";
import { NoAccess } from "@/components/admin/no-access";
import { getSetupChecklist, type SetupChecklist as SetupChecklistData } from "@/lib/onboarding/checklist";
import { StudioDashboard } from "@/components/admin/studio-dashboard";
import { SetupChecklist } from "@/components/admin/onboarding/setup-checklist";
import { countUnassignedUpcoming } from "@/lib/bookings/schedule";
import { studioNow } from "@/lib/slot-time";
import { DashboardTour } from "@/components/admin/onboarding/dashboard-tour";
import { studioUrl } from "@/lib/domain-name";
import { staffTabName } from "@/lib/auth/tab-name";

interface AdminPageProps {
  params: Promise<{ tenantSlug: string }>;
}

export async function generateMetadata({ params }: AdminPageProps): Promise<Metadata> {
  const { tenantSlug } = await params;
  const tenant = await db.tenant.findUnique({ where: { slug: tenantSlug }, select: { name: true } });
  return { title: tenant ? `Overview | ${await staffTabName(tenant.name)}` : await staffTabName() };
}

/**
 * Onboarding help for the signed-in user: the setup checklist (this studio's own owner, until
 * they close it) and whether the tour should start on its own (never finished or skipped).
 * The admin layout has already checked that the user is staff of this studio.
 */
async function onboardingFor(
  tenantSlug: string,
): Promise<{ checklist: SetupChecklistData | null; autoStartTour: boolean }> {
  const none = { checklist: null, autoStartTour: false };
  const user = await getCurrentUser();
  if (!user) return none;
  const row = await db.user.findUnique({
    where: { id: user.id },
    select: { onboardingChecklistDismissedAt: true, onboardingTourSeenAt: true },
  });
  if (!row) return none;

  let checklist: SetupChecklistData | null = null;
  if (user.role === "STUDIO_OWNER" && user.tenantId && !row.onboardingChecklistDismissedAt) {
    const tenant = await db.tenant.findUnique({ where: { slug: tenantSlug }, select: { id: true } });
    if (tenant && tenant.id === user.tenantId) checklist = await getSetupChecklist(tenant.id);
  }
  return { checklist, autoStartTour: !row.onboardingTourSeenAt };
}

// Any team member; each tile shows only when their access covers it.
export default async function AdminDashboardPage({ params }: AdminPageProps) {
  const { tenantSlug } = await params;
  const viewer = await adminPageAccess(tenantSlug);
  if (!viewer) return <NoAccess tenantSlug={tenantSlug} />;
  const sections = dashboardSectionsFor(viewer.access);
  // Only the sections they may see are loaded, so nothing else reaches the browser.
  const [analytics, onboarding] = await Promise.all([loadStudioAnalytics(tenantSlug, sections), onboardingFor(tenantSlug)]);

  if (!analytics) {
    notFound();
  }

  // The flag is for whoever sees every booking (VIEW or more), not "Only their own".
  const unassignedUpcoming = levelAtLeast(viewer.access.areas.bookings, "VIEW")
    ? await countUnassignedUpcoming(analytics.tenant.id, studioNow().dateKey)
    : 0;

  const bookingUrl = studioUrl(tenantSlug, "/");

  // A stand-alone account (no login yet) is invited to use one sign-in for all its studios.
  const me = await getCurrentUser();
  const offerOneLogin = !!me && !me.loginId && me.role !== "SUPER_ADMIN";

  return (
    <PageShell>
      {offerOneLogin && <OneLoginInvite />}
      <StudioDashboard
        data={analytics}
        unassignedUpcoming={unassignedUpcoming}
        guide={
          onboarding.checklist ? (
            <SetupChecklist tenantSlug={tenantSlug} checklist={onboarding.checklist} bookingUrl={bookingUrl} />
          ) : null
        }
      />
      <Suspense fallback={null}>
        <DashboardTour tenantSlug={tenantSlug} autoStart={onboarding.autoStartTour} />
      </Suspense>
    </PageShell>
  );
}
