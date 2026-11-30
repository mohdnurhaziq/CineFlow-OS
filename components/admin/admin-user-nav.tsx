"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut, LogIn, PlayCircle } from "lucide-react";
import { logoutAction, type SessionUser } from "@/lib/auth/session";
import { signedOutHref } from "@/lib/auth/signed-out";
import { signOutNavigate } from "@/lib/auth/handoff-client";
import { studioPath } from "@/lib/domain-name";
import { SessionMenu } from "@/components/auth/session-menu";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import type { SwitcherEntry } from "@/lib/auth/switcher";

interface AdminUserNavProps {
  tenantSlug: string;
  user: SessionUser | null;
  /** Shown under the name: "Studio owner", the team member's role, or the account type. */
  roleLabel?: string;
  /** The person's studios (empty unless they have a login). */
  switcher?: SwitcherEntry[];
}

export function AdminUserNav({ tenantSlug, user, roleLabel, switcher = [] }: AdminUserNavProps) {
  const router = useRouter();

  const handleLogout = async () => {
    const res = await logoutAction();
    const back = signedOutHref(studioPath(tenantSlug, "/login"));
    // On a studio's own domain, the platform clears its cookie too, then brings the browser back.
    if (res.via) {
      signOutNavigate(res.via, back);
      return;
    }
    router.push(back);
    router.refresh();
  };

  if (!user) {
    return (
      <Link
        href={studioPath(tenantSlug, "/login")}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-ink-amber-400 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition-colors"
      >
        <LogIn className="size-3.5" />
        <span>Studio Login</span>
      </Link>
    );
  }

  const initials = user.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "U";

  return (
    <div data-tour="account" className="flex items-center gap-1 sm:gap-2.5">
      {/* Who is signed in. Left out on a phone, where the buttons need the room. */}
      <div className="hidden sm:flex items-center gap-2">
        <div className="size-7 rounded-full bg-control border border-line-strong flex items-center justify-center text-[11px] font-bold text-ink-amber-400">
          {initials}
        </div>
        <div className="hidden md:flex flex-col text-left">
          <span className="text-xs font-medium text-ink line-clamp-1">{user.name}</span>
          <span className="text-[11px] font-mono text-ink-muted uppercase">{roleLabel ?? user.role.replace(/_/g, " ")}</span>
        </div>
      </div>

      <Link
        href={studioPath(tenantSlug, "/admin?tour=1")}
        title="Take the tour"
        aria-label="Take the tour"
        className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-control transition-colors"
      >
        <PlayCircle className="size-3.5" />
      </Link>

      <ThemeSwitch variant="button" />

      <SessionMenu tenantSlug={tenantSlug} entries={switcher} />

      <button
        type="button"
        onClick={handleLogout}
        title="Sign Out"
        className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-control transition-colors"
      >
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}
