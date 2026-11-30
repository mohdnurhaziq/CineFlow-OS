"use client";

import { buttonVariants } from "@/components/ui/button";
import { useTransition } from "react";
import Link from "next/link";
import { LogIn, LogOut, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/lib/auth/session";
import { signedOutHref } from "@/lib/auth/signed-out";
import { signOutNavigate } from "@/lib/auth/handoff-client";
import { studioPath } from "@/lib/domain-name";
import { staffAreaName } from "@/lib/labels";
import { FOCUS_OUTLINE, FOCUS_OUTLINE_OVER_BUTTON } from "@/lib/ui/focus";
import { cn } from "@/lib/utils";
import { SessionMenu } from "@/components/auth/session-menu";
import type { SwitcherEntry } from "@/lib/auth/switcher";

interface ClientAccountMenuProps {
  tenantSlug: string;
  /** The signed-in client of this studio, or null when signed out. */
  client?: { name: string; email: string } | null;
  /** The signed-in staff/owner of this studio, or null if not staff. */
  staff?: { name: string; email?: string; role?: string } | null;
  /** Where to come back to after signing in (defaults to the current page). */
  returnTo?: string;
  /** The person's studios (empty unless they have a login). */
  switcher?: SwitcherEntry[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

/** Header control: "Studio admin" or "Studio team" when staff is signed in, "My account" when client is signed in, otherwise "Sign in". */
export function ClientAccountMenu({ tenantSlug, client, staff, returnTo, switcher = [] }: ClientAccountMenuProps) {
  const [isPending, startTransition] = useTransition();

  if (staff) {
    // `staff` is only someone of this studio (or the platform), so their account type is enough.
    const isOwner = staff.role === "STUDIO_OWNER" || staff.role === "SUPER_ADMIN";
    const area = staffAreaName(isOwner);
    return (
      <div className="inline-flex items-center rounded-lg border border-amber-500/30 bg-amber-500/10">
        <Link
          href={studioPath(tenantSlug, "/admin")}
          title={`Signed in as ${staff.name}`}
          aria-label={`${staff.name} · ${area} (signed in)`}
          className={`inline-flex items-center gap-1.5 pl-2.5 pr-2.5 sm:pr-3 py-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 rounded-l-lg text-xs font-semibold text-ink-amber-300 hover:text-ink-amber-200 hover:bg-amber-500/15 transition-colors ${FOCUS_OUTLINE}`}
        >
          <ShieldCheck className="hidden size-3.5 text-ink-amber-400 sm:block" />
          <span className="hidden lg:inline max-w-[10rem] truncate">{staff.name}</span>
          <span className="hidden lg:inline text-ink-amber-400">{`· ${area}`}</span>
          <span className="lg:hidden font-mono text-[11px]">{isOwner ? "Admin" : "Team"}</span>
        </Link>
        <SessionMenu tenantSlug={tenantSlug} entries={switcher} />
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              const res = await logoutAction();
              const back = signedOutHref(studioPath(tenantSlug));
              if (res.via) signOutNavigate(res.via, back);
              else window.location.href = back;
            })
          }
          title="Sign out"
          aria-label="Sign out"
          className={`inline-flex items-center justify-center px-2 py-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 self-stretch border-l border-amber-500/20 rounded-r-lg text-ink-amber-400/80 hover:text-ink hover:bg-amber-500/20 disabled:opacity-50 transition-colors ${FOCUS_OUTLINE}`}
        >
          <LogOut className="size-3.5" />
        </button>
      </div>
    );
  }

  if (!client) {
    const normalizedReturn = returnTo?.replace(/\/+$/, "").toLowerCase();
    const hasSpecificReturn =
      Boolean(normalizedReturn) && normalizedReturn !== studioPath(tenantSlug).toLowerCase();
    const loginHref = hasSpecificReturn
      ? studioPath(tenantSlug, `/login?callbackUrl=${encodeURIComponent(returnTo!)}`)
      : studioPath(tenantSlug, "/login");
    return (
      <Link
        href={loginHref}
        aria-label="Sign in"
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "max-sm:min-h-11 max-sm:min-w-11", FOCUS_OUTLINE_OVER_BUTTON)}
      >
        <LogIn className="size-3.5 text-ink-amber-400" />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-panel">
      <Link
        href={studioPath(tenantSlug, "/account")}
        title={`Signed in as ${client.email}`}
        aria-label={`${client.name} · My account (signed in)`}
        className={`inline-flex items-center gap-2 pl-1.5 pr-1.5 sm:pr-3 py-1 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 rounded-l-lg text-xs font-semibold text-ink-soft hover:text-ink hover:bg-control/60 transition-colors ${FOCUS_OUTLINE}`}
      >
        <span
          aria-hidden
          className="size-6 rounded-md bg-amber-500/15 border border-amber-500/30 text-ink-amber-400 text-[11px] font-bold flex items-center justify-center"
        >
          {initials(client.name)}
        </span>
        <span className="hidden lg:inline max-w-[10rem] truncate">{client.name}</span>
        <span className="hidden lg:inline text-ink-muted">· My account</span>
      </Link>
      <SessionMenu tenantSlug={tenantSlug} entries={switcher} />
      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const res = await logoutAction();
            const back = signedOutHref(studioPath(tenantSlug));
            if (res.via) signOutNavigate(res.via, back);
              else window.location.href = back;
          })
        }
        title="Sign out"
        aria-label="Sign out"
        className={`inline-flex items-center justify-center px-2 py-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 self-stretch border-l border-line rounded-r-lg text-ink-muted hover:text-ink hover:bg-control/60 disabled:opacity-50 transition-colors ${FOCUS_OUTLINE}`}
      >
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}
