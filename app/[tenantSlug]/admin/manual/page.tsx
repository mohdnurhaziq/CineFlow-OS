import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen } from "lucide-react";
import { PageHeader, PageShell } from "@/components/ui/page";
import { MANUAL_AREAS, MANUAL_TOPICS, manualTopicHref } from "@/lib/manual/topics";

interface ManualPageProps {
  params: Promise<{ tenantSlug: string }>;
}

export const metadata: Metadata = {
  title: "Manual | Studio Admin",
  description: "How the studio's system works and how to use it. For the studio's team only.",
};

/**
 * The admin manual's front page. It lives under the admin layout, which only lets the studio's
 * own team in (clients are sent to their account, visitors to sign in).
 */
export default async function ManualIndexPage({ params }: ManualPageProps) {
  const { tenantSlug } = await params;
  const areas = MANUAL_AREAS.filter((area) => MANUAL_TOPICS.some((t) => t.area === area));

  return (
    <PageShell width="detail">
      <PageHeader
        icon={BookOpen}
        title="Manual"
        description="How the system works behind the scenes and how to run your studio with it. Only your team can see these pages; clients never do."
      />

      {areas.map((area) => (
        <section key={area} className="space-y-3">
          <h2 className="text-[11px] font-mono uppercase tracking-widest text-ink-muted">{area}</h2>
          <ul className="space-y-3">
            {MANUAL_TOPICS.filter((t) => t.area === area).map((topic) => (
              <li key={topic.slug}>
                <Link
                  href={manualTopicHref(tenantSlug, topic.slug)}
                  className="group flex items-start justify-between gap-4 rounded-2xl border border-line bg-panel p-5 hover:border-line-strong hover:bg-panel transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-semibold text-ink group-hover:text-ink-amber-400 transition-colors">{topic.title}</p>
                    <p className="text-xs leading-relaxed text-ink-muted max-w-2xl">{topic.summary}</p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 mt-0.5 text-ink-muted group-hover:text-ink-amber-400 transition-colors" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PageShell>
  );
}
