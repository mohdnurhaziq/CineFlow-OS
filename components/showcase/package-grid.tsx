"use client";

import Link from "next/link";
import { Check, Calendar, Clock, Sparkles, Frame } from "lucide-react";
import { disciplineLabel, humanize } from "@/lib/labels";
import { studioPath } from "@/lib/domain-name";
import { formatMoney } from "@/lib/money";
import { brandVars } from "@/lib/theme/brand";

export interface ServicePackageItem {
  id: string;
  category: string;
  name: string;
  discipline: string;
  price: number;
  depositPrice: number;
  description: string;
  deliverables: string;
  turnaround: string;
  isFeatured: boolean;
  /** Total framed prints included with the package (0 = softcopy only). */
  includedPrintCount?: number;
}

interface PackageGridProps {
  packages: ServicePackageItem[];
  tenantSlug: string;
  currency: string;
  brandColor?: string | null;
}

export function PackageGrid({
  packages,
  tenantSlug,
  currency,
  brandColor,
}: PackageGridProps) {
  if (packages.length === 0) {
    return null;
  }


  return (
    <div className="space-y-8 pt-12 border-t border-line">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-line bg-raised text-xs font-mono text-ink-muted">
          <Sparkles className="size-3.5 text-ink-amber-400" />
          <span>PACKAGES &amp; PRICES</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Our packages
        </h2>
        <p className="text-xs sm:text-sm text-ink-muted">
          A deposit locks your calendar slot; the balance is due after the shoot, and unlocks your full-resolution files.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {packages.map((pkg) => {
          const deliverablePoints = pkg.deliverables
            .split(/[,;.\n]/)
            .map((s) => s.trim())
            .filter(Boolean);

          return (
            <div
              key={pkg.id}
              className={`p-6 sm:p-7 rounded-2xl border flex flex-col justify-between transition-all relative ${
                pkg.isFeatured
                  ? "bg-panel border-amber-500/50 shadow-xl shadow-amber-500/10 ring-1 ring-amber-500/30"
                  : "bg-panel border-line hover:border-line-strong"
              }`}
            >
              {pkg.isFeatured && (
                <div className="absolute -top-3 left-6 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-on-accent text-[11px] font-bold tracking-tight shadow-md">
                  FEATURED SESSION
                </div>
              )}

              <div className="space-y-6">
                {/* Header */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                    {disciplineLabel(pkg.discipline)} · {humanize(pkg.category)}
                  </span>
                  <h3 className="text-lg font-bold text-ink tracking-tight">{pkg.name}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{pkg.description}</p>
                </div>

                {/* Price and Deposit Callout */}
                <div className="p-3.5 rounded-xl border border-line bg-panel space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-ink-muted">Price</span>
                    <span className="font-mono text-2xl font-black text-ink tabular-nums">
                      {formatMoney(currency, pkg.price)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-line/80">
                    <span className="text-ink-amber-400">Deposit to book:</span>
                    <span className="text-ink-amber-400 font-bold tabular-nums">
                      {formatMoney(currency, pkg.depositPrice)}
                    </span>
                  </div>
                </div>

                {(pkg.includedPrintCount ?? 0) > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-[11px] font-mono text-ink-amber-300">
                    <Frame className="size-3.5" />
                    <span>Includes {pkg.includedPrintCount} framed {pkg.includedPrintCount === 1 ? "print" : "prints"}</span>
                  </div>
                )}

                {/* Turnaround Badge */}
                <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
                  <Clock className="size-3.5 text-ink-muted" />
                  <span>Ready in: {pkg.turnaround}</span>
                </div>

                {/* Deliverables Checklist */}
                <div className="space-y-2 border-t border-line/80 pt-4">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                    What&apos;s included:
                  </span>
                  <ul className="space-y-2">
                    {deliverablePoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-ink-mid">
                        <Check className="size-3.5 text-ink-amber-400 shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Book CTA */}
              <div className="pt-6">
                <Link
                  href={studioPath(tenantSlug, `/book?category=${pkg.category}&packageId=${pkg.id}`)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold bg-brand text-brand-on transition-all active:scale-[0.98] shadow-md"
                  style={{
                    ...brandVars(brandColor),
                    boxShadow: `0 4px 14px ${brandColor || "#f59e0b"}25`,
                  }}
                >
                  <Calendar className="size-4" />
                  Book This Session
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
