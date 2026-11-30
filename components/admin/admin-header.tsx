import Link from "next/link";
import { Film, Globe } from "lucide-react";
import { db } from "@/lib/db";
import { AdminNavBar } from "@/components/admin/admin-nav-bar";
import { AdminUserNav } from "@/components/admin/admin-user-nav";
import { disciplineLabel, staffAreaName } from "@/lib/labels";
import { ToastAnchor } from "@/components/ui/toast-anchor";
import { FOCUS_OUTLINE } from "@/lib/ui/focus";
import { SkipLink } from "@/components/ui/skip-link";
import type { SessionUser } from "@/lib/auth/session";
import { levelAtLeast, loadAccess } from "@/lib/auth/access";
import { isStudioOwner } from "@/lib/auth/admin-page";
import { studioPath } from "@/lib/domain-name";
import { loadPlanStatus } from "@/lib/billing/guard";
import { ALL_FEATURES } from "@/lib/billing/plans";
import { loadSwitcher } from "@/lib/auth/switcher";

interface AdminHeaderProps {
  tenant: { id: string; name: string; slug: string; discipline: string };
  /** The signed-in team member. */
  user: SessionUser;
}

/**
 * The admin console's top bar: studio name (to the dashboard), the team member's menu and the
 * admin menu with its live counts. Used by the admin layout, and by the pages outside it that the
 * team opens from the console (a client's gallery, a proposal, a call sheet, release forms), so
 * the team always sees the same bar.
 */
export async function AdminHeader({ tenant, user }: AdminHeaderProps) {
  // The menu shows only what this person can open.
  const [access, member, switcher] = await Promise.all([
    loadAccess({ id: user.id, role: user.role, tenantId: tenant.id }),
    db.user.findUnique({ where: { id: user.id }, select: { teamRole: { select: { name: true } } } }),
    loadSwitcher(tenant.slug),
  ]);
  const isOwner = isStudioOwner(user, tenant.id);
  // Menu items for features the studio's plan lacks get a lock; a super-admin has everything.
  const planStatusNow = await loadPlanStatus(tenant.id);
  const lockedFeatures = user.role === "SUPER_ADMIN" ? [] : ALL_FEATURES.filter((f) => !planStatusNow.features.has(f));
  // Under their name: the owner is the studio owner; a team member shows their role ("Front desk").
  const roleLabel =
    user.role === "STUDIO_OWNER" ? "Studio owner" : (member?.teamRole?.name ?? user.role.replace(/_/g, " "));

  // Live counts for the menu badges, for those who see them: payments to verify, print orders to start.
  const [pendingCount, newPrintOrderCount] = await Promise.all([
    access.ticks.approvePayments || levelAtLeast(access.areas.invoices, "VIEW")
      ? db.milestoneInvoice.count({ where: { tenantId: tenant.id, status: "PENDING_VERIFICATION" } })
      : 0,
    levelAtLeast(access.areas.printOrders, "VIEW") ? db.printOrder.count({ where: { tenantId: tenant.id, status: "NEW" } }) : 0,
  ]);

  return (
    <header className="border-b border-line bg-panel/95 backdrop-blur-md sticky top-0 z-40 print:hidden">
      <ToastAnchor />
      <SkipLink />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Brand Bar */}
        <div className="h-16 flex items-center justify-between gap-2 border-b border-line/60">
          {/* Brand & Studio Scope: on a phone it gives way, so the buttons stay on screen */}
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href={studioPath(tenant.slug, "/admin")}
              title={isOwner ? "Admin dashboard" : "Studio dashboard"}
              className={`flex min-w-0 max-sm:min-h-11 items-center gap-2 group rounded-lg text-ink-muted hover:text-ink transition-colors ${FOCUS_OUTLINE}`}
            >
              <div className="size-8 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-ink-amber-400 group-hover:scale-105 transition-transform">
                <Film className="size-4" />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="line-clamp-2 break-words font-bold text-sm tracking-tight text-ink group-hover:text-ink-amber-400 transition-colors">
                  {tenant.name}
                </span>
                <span className="truncate text-[11px] font-mono text-ink-muted uppercase tracking-normal sm:tracking-widest">{staffAreaName(isOwner)}</span>
              </div>
            </Link>

            <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[11px] font-mono uppercase bg-control text-ink-mid border border-line-strong">
              {disciplineLabel(tenant.discipline)}
            </span>
          </div>

          {/* Right Header Actions: User Profile & Studio Website */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <Link
              href={studioPath(tenant.slug)}
              aria-label="View studio website"
              title="View studio website"
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 max-sm:min-h-11 max-sm:min-w-11 rounded-lg text-xs font-mono text-ink-muted hover:text-ink hover:bg-control/80 transition-colors ${FOCUS_OUTLINE}`}
            >
              <Globe className="size-3.5 text-ink-amber-400" />
              <span className="hidden lg:inline">View studio website</span>
            </Link>
            <div className="hidden h-4 w-px bg-control sm:block" />
            <AdminUserNav tenantSlug={tenant.slug} user={user} roleLabel={roleLabel} switcher={switcher} />
          </div>
        </div>

        {/* Administrative Domain Navigation Tabs */}
        <div className="py-1">
          <AdminNavBar
            tenantSlug={tenant.slug}
            access={access}
            isOwner={isOwner}
            pendingVerificationCount={pendingCount}
            newPrintOrderCount={newPrintOrderCount}
            lockedFeatures={lockedFeatures}
          />
        </div>
      </div>
    </header>
  );
}
