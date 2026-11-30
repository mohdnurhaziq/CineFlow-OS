"use client";

import Link from "next/link";
import { MessageSquare, Calendar, Aperture } from "lucide-react";
import { ClientAccountMenu } from "@/components/account/client-account-menu";
import { disciplineLabel } from "@/lib/labels";
import { ToastAnchor } from "@/components/ui/toast-anchor";
import { studioPath } from "@/lib/domain-name";
import type { SwitcherEntry } from "@/lib/auth/switcher";
import { brandVars } from "@/lib/theme/brand";
import { FOCUS_OUTLINE } from "@/lib/ui/focus";
import { SkipLink } from "@/components/ui/skip-link";

interface ShowcaseNavProps {
  tenant: {
    name: string;
    slug: string;
    discipline: string;
    brandColor?: string | null;
  };
  studioLead?: {
    name: string;
    phone?: string | null;
  } | null;
  /** Signed-in client of this studio, if any. */
  client?: { name: string; email: string } | null;
  /** Signed-in staff/owner of this studio, if any. */
  staff?: { name: string; email?: string; role?: string } | null;
  /** The wall-art visualizer is on the studio's plan; the link is hidden when it isn't. */
  showWallArt?: boolean;
  /** The person's studios (empty unless they have a login). */
  switcher?: SwitcherEntry[];
}

export function ShowcaseNav({ tenant, studioLead, client = null, staff = null, showWallArt = true, switcher = [] }: ShowcaseNavProps) {
  const brandColor = tenant.brandColor || "#f59e0b";
  const whatsappNumber = studioLead?.phone ? studioLead.phone.replace(/[^0-9]/g, "") : "60123456789";
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Hello ${tenant.name}! I am exploring your CineFlow showcase and would like to inquire about booking a production session.`
  )}`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line/80 bg-page/85 backdrop-blur-md">
      <ToastAnchor />
      <SkipLink />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand. No link back to the platform: this is the studio's own website, for its clients. */}
        {/* On a phone the studio's name gives way, so the buttons stay on screen. */}
        <div className="flex min-w-0 items-center gap-3">
          <Link href={studioPath(tenant.slug)} className={`flex min-w-0 min-h-11 items-center gap-2.5 group rounded-lg ${FOCUS_OUTLINE}`}>
            <div
              className="size-8 shrink-0 rounded-lg flex items-center justify-center font-bold bg-brand text-brand-on text-sm shadow-md transition-transform group-hover:scale-105"
              style={brandVars(brandColor)}
            >
              {tenant.name.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="line-clamp-2 break-words font-bold tracking-tight text-ink text-sm sm:text-base">
                  {tenant.name}
                </span>
                <span
                  className="text-brand-ink hidden lg:inline text-[11px] font-mono px-1.5 py-0.2 rounded border"
                  style={{
                    borderColor: `${brandColor}40`,
                    backgroundColor: `${brandColor}15`,
                    ...brandVars(brandColor),
                  }}
                >
                  {disciplineLabel(tenant.discipline)}
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Action CTAs */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {showWallArt && (
          <Link
            href={studioPath(tenant.slug, "/visualizer")}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line hover:border-line-strong bg-panel text-xs font-mono text-ink-mid hover:text-ink transition-all ${FOCUS_OUTLINE}`}
          >
            <Aperture className="size-3.5 text-ink-amber-400" />
            <span>Wall Art</span>
          </Link>
          )}

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Inquire with ${tenant.name} on WhatsApp`}
            // For visitors. Someone signed in has account and sign-out buttons that need the room on a phone.
            className={`${staff || client ? "hidden sm:inline-flex" : "inline-flex"} items-center justify-center gap-1.5 px-3 py-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 rounded-lg border border-line hover:border-line-strong bg-panel text-xs font-semibold text-ink-mid hover:text-ink transition-all active:scale-[0.98] ${FOCUS_OUTLINE}`}
          >
            <MessageSquare className="size-3.5 text-ink-emerald-400" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>

          <ClientAccountMenu tenantSlug={tenant.slug} client={client} staff={staff} switcher={switcher} />

          <Link
            href={studioPath(tenant.slug, "/book")}
            aria-label={`Book Session with ${tenant.name}`}
            className={`inline-flex items-center justify-center gap-1.5 ${staff || client ? "px-2.5 sm:px-3.5" : "px-3.5"} py-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 rounded-lg text-xs sm:text-sm font-bold bg-brand text-brand-on shadow-lg active:scale-[0.98] transition-all ${FOCUS_OUTLINE}`}
            style={{
              ...brandVars(brandColor),
              boxShadow: `0 4px 14px ${brandColor}30`,
            }}
          >
            <Calendar className={`size-3.5 ${staff || client ? "hidden sm:block" : ""}`} />
            <span className="hidden sm:inline">Book Session</span>
            <span className="sm:hidden">Book</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
