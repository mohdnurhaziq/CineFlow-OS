"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ChevronDown,
  LogOut,
  LayoutDashboard,
  FolderLock,
  CalendarClock,
  Receipt,
  Globe,
  PlayCircle,
  UserCheck,
} from "lucide-react";
import { logoutAction } from "@/lib/auth/session";
import { signedOutHref } from "@/lib/auth/signed-out";
import { signOutNavigate } from "@/lib/auth/handoff-client";
import { studioPath } from "@/lib/domain-name";
import { SessionMenu } from "@/components/auth/session-menu";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import type { SwitcherEntry } from "@/lib/auth/switcher";
import { FOCUS_OUTLINE } from "@/lib/ui/focus";
import { currentPortalTab, type PortalTab } from "@/lib/portal-tabs";

interface ClientUserNavProps {
  tenantSlug: string;
  client: {
    name: string;
    email: string;
    phone?: string | null;
  };
  /** The person's studios (empty unless they have a login). */
  switcher?: SwitcherEntry[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "C";
}

export function ClientUserNav({ tenantSlug, client, switcher = [] }: ClientUserNavProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      const res = await logoutAction();
      const back = signedOutHref(studioPath(tenantSlug, "/login"));
      // On a studio's own domain, the platform clears its cookie too, then brings the browser back.
      if (res.via) {
        signOutNavigate(res.via, back);
        return;
      }
      router.push(back);
      router.refresh();
    });
  };

  const clientInitials = initials(client.name);
  const here = currentPortalTab(tenantSlug, usePathname() ?? "", useSearchParams()?.get("tab") ?? null);
  /** Marks the menu's row for the part of the portal that is open. */
  const currentAs = (tab: PortalTab) => (here === tab ? ("page" as const) : undefined);

  return (
    <div className="flex items-center sm:gap-1">
      <ThemeSwitch variant="button" />
      <SessionMenu tenantSlug={tenantSlug} entries={switcher} />
      <DropdownMenu.Root open={open} onOpenChange={setOpen}>
        <DropdownMenu.Trigger
          aria-label={`${client.name} · Client account menu`}
          className={`group flex items-center justify-center gap-2 p-1.5 sm:px-2.5 sm:py-1.5 max-sm:min-h-11 max-sm:min-w-11 rounded-xl border border-line hover:border-line-strong bg-raised/60 hover:bg-control/60 transition-colors cursor-pointer ${FOCUS_OUTLINE}`}
        >
          <div className="size-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-ink-amber-400 text-xs font-bold font-mono tracking-tight group-hover:scale-105 transition-transform">
            {clientInitials}
          </div>
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-semibold text-ink max-w-[120px] truncate leading-tight">
              {client.name}
            </span>
            <span className="text-[11px] font-mono text-ink-muted uppercase tracking-wider leading-tight">
              Client
            </span>
          </div>
          <ChevronDown
            className={`hidden sm:block size-3 text-ink-muted group-hover:text-ink-soft transition-transform duration-200 ${
              open ? "rotate-180 text-ink-amber-400" : ""
            }`}
          />
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 min-w-[240px] max-w-[280px] rounded-xl border border-line bg-panel/98 backdrop-blur-xl p-1.5 shadow-2xl shadow-scrim/80 animate-in fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 focus:outline-none"
          >
            {/* User Profile Header */}
            <div className="px-3 py-2.5 border-b border-line/80 mb-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-ink truncate">{client.name}</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[11px] font-mono bg-amber-500/15 text-ink-amber-300 border border-amber-500/30">
                  <UserCheck className="size-2.5" />
                  Verified
                </span>
              </div>
              <div className="text-[11px] text-ink-muted truncate mt-0.5">{client.email}</div>
            </div>

            {/* Quick Account Navigation */}
            <div className="space-y-0.5">
              <DropdownMenu.Item asChild>
                <Link
                  href={studioPath(tenantSlug, "/account")}
                  aria-current={currentAs("overview")}
                  onClick={() => setOpen(false)}
                  className="flex max-sm:min-h-11 items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-ink-mid hover:text-ink hover:bg-control/80 cursor-pointer outline-none transition-colors"
                >
                  <LayoutDashboard className="size-3.5 text-ink-muted" />
                  <span>Portal Overview</span>
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href={studioPath(tenantSlug, "/account?tab=projects")}
                  aria-current={currentAs("projects")}
                  onClick={() => setOpen(false)}
                  className="flex max-sm:min-h-11 items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-ink-mid hover:text-ink hover:bg-control/80 cursor-pointer outline-none transition-colors"
                >
                  <FolderLock className="size-3.5 text-ink-muted" />
                  <span>Galleries</span>
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href={studioPath(tenantSlug, "/account?tab=bookings")}
                  aria-current={currentAs("bookings")}
                  onClick={() => setOpen(false)}
                  className="flex max-sm:min-h-11 items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-ink-mid hover:text-ink hover:bg-control/80 cursor-pointer outline-none transition-colors"
                >
                  <CalendarClock className="size-3.5 text-ink-muted" />
                  <span>My Bookings</span>
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href={studioPath(tenantSlug, "/account?tab=invoices")}
                  aria-current={currentAs("invoices")}
                  onClick={() => setOpen(false)}
                  className="flex max-sm:min-h-11 items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-ink-mid hover:text-ink hover:bg-control/80 cursor-pointer outline-none transition-colors"
                >
                  <Receipt className="size-3.5 text-ink-muted" />
                  <span>Billing & Invoices</span>
                </Link>
              </DropdownMenu.Item>
            </div>

            <div className="h-px bg-control/80 my-1" />

            {/* The studio's public website (portfolio, packages, wall art) */}
            <DropdownMenu.Item asChild>
              <Link
                href={studioPath(tenantSlug)}
                onClick={() => setOpen(false)}
                className="flex max-sm:min-h-11 items-center justify-between px-2.5 py-2 rounded-lg text-xs text-ink-mid hover:text-ink hover:bg-control/80 cursor-pointer outline-none transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="size-3.5 text-ink-muted" />
                  <span>Studio website</span>
                </span>
                <span className="text-[11px] font-mono text-ink-muted">Public</span>
              </Link>
            </DropdownMenu.Item>

            {/* Replays the first-time tour of the portal */}
            <DropdownMenu.Item asChild>
              <Link
                href={studioPath(tenantSlug, "/account?tour=1")}
                onClick={() => setOpen(false)}
                className="flex max-sm:min-h-11 items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-ink-mid hover:text-ink hover:bg-control/80 cursor-pointer outline-none transition-colors"
              >
                <PlayCircle className="size-3.5 text-ink-muted" />
                <span>Take the tour</span>
              </Link>
            </DropdownMenu.Item>

            <div className="h-px bg-control/80 my-1" />

            {/* Sign Out Action */}
            <DropdownMenu.Item asChild>
              <button
                type="button"
                disabled={isPending}
                onClick={handleLogout}
                className="w-full flex max-sm:min-h-11 items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-ink-rose-400 hover:text-ink-rose-300 hover:bg-rose-500/10 cursor-pointer outline-none transition-colors disabled:opacity-50"
              >
                <LogOut className="size-3.5 text-ink-rose-400" />
                <span>{isPending ? "Signing out..." : "Sign out"}</span>
              </button>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
