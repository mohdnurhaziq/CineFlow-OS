import { chipClass, chipCountClass, chipListClass } from "@/components/ui/tabs";
import { PageHeader, PageShell } from "@/components/ui/page";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Inbox, Images } from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { PROJECT_STAGE_LABELS } from "@/lib/projects/constants";
import { formatSlotDate, studioTodayStart } from "@/lib/slot-time";
import { PROJECT_LIST_TABS, countAdminProjects, loadAdminProjects, type ProjectListTab } from "@/lib/projects/list";
import { catchUpShotStages } from "@/lib/projects/stage";
import { levelAtLeast } from "@/lib/auth/access";
import { adminPageAccess } from "@/lib/auth/admin-page";
import { NoAccess } from "@/components/admin/no-access";
import { studioPath } from "@/lib/domain-name";
import { staffTabName } from "@/lib/auth/tab-name";

interface ProjectsPageProps {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ tab?: string }>;
}

const TAB_LABELS: Record<ProjectListTab, string> = { productions: "Productions", sessions: "Sessions", all: "All" };

export async function generateMetadata({ params }: ProjectsPageProps): Promise<Metadata> {
  const { tenantSlug } = await params;
  const tenant = await db.tenant.findUnique({ where: { slug: tenantSlug }, select: { name: true } });
  return { title: tenant ? `Galleries | ${await staffTabName(tenant.name)}` : "Galleries" };
}

// Galleries access; at "Only their own", the list holds only the projects they lead or are assigned to.
export default async function AdminProjectsPage({ params, searchParams }: ProjectsPageProps) {
  const { tenantSlug } = await params;
  const { tab: tabParam } = await searchParams;
  const tab: ProjectListTab = PROJECT_LIST_TABS.includes(tabParam as ProjectListTab) ? (tabParam as ProjectListTab) : "productions";
  const viewer = await adminPageAccess(tenantSlug);
  if (!viewer || !levelAtLeast(viewer.access.areas.galleries, "OWN")) return <NoAccess tenantSlug={tenantSlug} />;
  const tenant = await db.tenant.findUnique({ where: { slug: tenantSlug }, select: { id: true, slug: true, currency: true } });
  if (!tenant) notFound();

  // A session whose time has passed counts as shot.
  await catchUpShotStages(tenant.id);

  const listViewer = { id: viewer.user.id, access: viewer.access };
  // Budgets and paid status only with Invoices access; without it they aren't loaded.
  const money = levelAtLeast(viewer.access.areas.invoices, "VIEW");
  const [counts, projects] = await Promise.all([
    countAdminProjects(tenant.id, listViewer),
    loadAdminProjects(tenant.id, listViewer, { tab, money }),
  ]);

  return (
    <PageShell>
      <PageHeader
        icon={Images}
        title="Galleries"
        description="Every confirmed booking and signed proposal has a gallery: upload the client&apos;s photos here. Productions also get shoot-day planning."
      />

      <nav aria-label="Project kinds" className={chipListClass}>
        {PROJECT_LIST_TABS.map((t) => (
          <Link
            key={t}
            href={t === "productions" ? studioPath(tenant.slug, "/admin/projects") : studioPath(tenant.slug, `/admin/projects?tab=${t}`)}
            aria-current={t === tab ? "page" : undefined}
            className={chipClass(t === tab)}
          >
            {TAB_LABELS[t]} <span className={chipCountClass(t === tab)}>{counts[t]}</span>
          </Link>
        ))}
      </nav>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-line bg-sunken p-10 text-center space-y-2">
          <Inbox className="size-8 text-ink-muted mx-auto" />
          <p className="text-sm text-ink-mid">No {tab === "all" ? "galleries" : TAB_LABELS[tab].toLowerCase()} yet.</p>
          <p className="text-xs text-ink-muted">
            Every confirmed booking gets a gallery automatically: sessions (convocation, portrait, Raya) under Sessions, productions
            (weddings, commercial, events) here. Signed{" "}
            <Link href={studioPath(tenant.slug, "/admin/proposals")} className="text-ink-amber-400 hover:underline">
              proposals
            </Link>{" "}
            become productions.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-line overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[11px] font-mono uppercase text-ink-muted bg-raised/60 border-b border-line">
              <tr>
                <th scope="col" className="text-left px-4 py-3">Project</th>
                <th scope="col" className="text-left px-4 py-3">Client</th>
                <th scope="col" className="text-left px-4 py-3">Stage</th>
                <th scope="col" className="text-left px-4 py-3">Next shoot day</th>
                <th scope="col" className="text-left px-4 py-3">Files</th>
                {money && <th scope="col" className="text-right px-4 py-3">Budget</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {projects.map((p) => {
                const today = studioTodayStart().getTime();
                const next = p.callSheets.find((c) => c.shootDate.getTime() >= today);
                const files = p.deliverables.reduce((n, d) => n + d._count.items, 0);
                return (
                  <tr key={p.id} className="hover:bg-raised/30">
                    <td className="px-4 py-3">
                      <Link href={studioPath(tenant.slug, `/admin/projects/${p.id}`)} className="font-semibold text-ink hover:text-ink-amber-400">
                        {p.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[11px] font-mono text-ink-muted">{p.projectNumber}</span>
                        {p.booking && (
                          <span className="px-1.5 py-0.2 rounded text-[11px] font-mono bg-blue-500/10 text-ink-blue-400 border border-blue-500/20">
                            Booking {p.booking.trackingCode}
                          </span>
                        )}
                        {p.proposal && (
                          <span className="px-1.5 py-0.2 rounded text-[11px] font-mono bg-purple-500/10 text-ink-purple-400 border border-purple-500/20">
                            Proposal {p.proposal.proposalNumber}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-mid">{p.client.name}</td>
                    <td className="px-4 py-3 text-ink-mid">{PROJECT_STAGE_LABELS[p.status as keyof typeof PROJECT_STAGE_LABELS] ?? p.status}</td>
                    <td className="px-4 py-3 text-ink-muted text-xs">
                      {next
                        ? formatSlotDate(next.shootDate, { weekday: "short", day: "numeric", month: "short", year: "numeric" })
                        : p.kind === "SESSION" && p.shootDates
                          ? formatSlotDate(`${p.shootDates.slice(0, 10)}T00:00:00.000Z`, { weekday: "short", day: "numeric", month: "short", year: "numeric" })
                          : "Not scheduled"}
                    </td>
                    <td className="px-4 py-3 text-ink-muted text-xs">{files === 0 ? "None yet" : `${files} delivered`}</td>
                    {p.money && (
                      <td className="px-4 py-3 text-right font-mono text-ink-soft">
                        {formatMoney(tenant.currency, p.money.budget)}
                        <div className="text-[11px] text-ink-muted">{p.money.isFinalBalancePaid ? "Fully paid" : "Balance open"}</div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  );
}
