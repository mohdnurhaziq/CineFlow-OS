"use client";

import { buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { ClientNavBar } from "./client-nav-bar";
import { ClientUserNav } from "./client-user-nav";
import { disciplineLabel } from "@/lib/labels";
import { ToastAnchor } from "@/components/ui/toast-anchor";
import { studioPath } from "@/lib/domain-name";
import type { SwitcherEntry } from "@/lib/auth/switcher";
import { brandVars } from "@/lib/theme/brand";
import { FOCUS_OUTLINE, FOCUS_OUTLINE_OVER_BUTTON } from "@/lib/ui/focus";
import { cn } from "@/lib/utils";
import { SkipLink } from "@/components/ui/skip-link";

interface ClientAccountHeaderProps {
  tenant: {
    id?: string;
    name: string;
    slug: string;
    brandColor?: string | null;
    discipline?: string | null;
  };
  client: {
    name: string;
    email: string;
    phone?: string | null;
  };
  badges: {
    unpaidInvoices: number;
    activeBookings: number;
    projects: number;
    proposals: number;
  };
  /** The person's studios (empty unless they have a login). */
  switcher?: SwitcherEntry[];
}

export function ClientAccountHeader({ tenant, client, badges, switcher = [] }: ClientAccountHeaderProps) {
  const brandColor = tenant.brandColor || "#f59e0b";

  return (
    <header className="border-b border-line bg-panel/95 backdrop-blur-md sticky top-0 z-40 print:hidden">
      <ToastAnchor />
      <SkipLink />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Tier 1: Studio Brand & Client Identity Bar */}
        <div className="h-16 flex items-center justify-between border-b border-line/60 gap-3">
          {/* Left: Studio Branding & Client Scope */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link
              href={studioPath(tenant.slug, "/account")}
              className={`flex items-center gap-2.5 max-sm:min-h-11 group rounded-lg text-ink-muted hover:text-ink transition-colors min-w-0 ${FOCUS_OUTLINE}`}
              title="Client Hub Overview"
            >
              <div
                className="size-8 rounded-lg flex items-center justify-center font-bold bg-brand text-brand-on text-xs shadow-md group-hover:scale-105 transition-transform flex-shrink-0"
                style={brandVars(brandColor)}
              >
                {tenant.name.slice(0, 1)}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm tracking-tight text-ink group-hover:text-ink-amber-400 transition-colors truncate">
                  {tenant.name}
                </span>
                <span className="text-[11px] font-mono text-ink-amber-400/90 uppercase whitespace-nowrap tracking-normal sm:tracking-widest">
                  Client portal
                </span>
              </div>
            </Link>

            {tenant.discipline && (
              <span className="hidden lg:inline-block px-2 py-0.5 rounded text-[11px] font-mono uppercase bg-control text-ink-mid border border-line-strong/80 truncate">
                {disciplineLabel(tenant.discipline)}
              </span>
            )}
          </div>

          {/* Right Header Actions: Quick Book & Client Menu (studio website link lives in the menu) */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <Link
              href={studioPath(tenant.slug, "/book")}
              data-tour="client-book"
              className={cn(buttonVariants({ size: "sm" }), "max-sm:min-h-11 max-sm:min-w-11", FOCUS_OUTLINE_OVER_BUTTON)}
            >
              <CalendarPlus className="hidden size-3.5 sm:block" />
              <span className="hidden sm:inline">Book Session</span>
              <span className="sm:hidden">Book</span>
            </Link>

            <div data-tour="client-account">
              <ClientUserNav tenantSlug={tenant.slug} client={client} switcher={switcher} />
            </div>
          </div>
        </div>

        {/* Tier 2: Persistent Client Navigation Tabs */}
        <div className="py-1">
          <ClientNavBar tenantSlug={tenant.slug} badges={badges} />
        </div>
      </div>
    </header>
  );
}
