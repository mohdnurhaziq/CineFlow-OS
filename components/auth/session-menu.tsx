"use client";

import { useTransition } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ArrowLeftRight, Check, LogOut } from "lucide-react";
import { signOutEverywhere } from "@/lib/actions/one-login";
import { signedOutHref } from "@/lib/auth/signed-out";
import { studioPath } from "@/lib/domain-name";
import type { SwitcherEntry } from "@/lib/auth/switcher";
import { ThemeSwitch } from "@/components/theme/theme-switch";

/** One studio in the list: its name, the person's role there, and a mark on the one they are in. */
export function SwitcherRow({ entry }: { entry: SwitcherEntry }) {
  return (
    <span className="flex w-full items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-ink">{entry.tenantName}</span>
        <span className="block truncate text-[11px] font-mono uppercase tracking-wide text-ink-muted">{entry.roleLabel}</span>
      </span>
      {entry.current && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-mono text-ink-amber-300">
          <Check className="size-3" aria-hidden="true" />
          Current
        </span>
      )}
    </span>
  );
}

const item = "flex cursor-pointer items-center rounded-lg px-3 py-2.5 outline-none data-[highlighted]:bg-control/80";

/**
 * The account menu's studios and sign-out part: "Switch studio" when the person belongs to more than
 * one (a link per studio, the current one marked), and "Sign out everywhere" for everyone signed in.
 * `themeChoice` adds the person's theme, in the admin and client portal (not on studios' websites,
 * which take the studio's theme).
 */
export function SessionMenu({ tenantSlug, entries, themeChoice }: { tenantSlug: string; entries: SwitcherEntry[]; themeChoice?: boolean }) {
  const [pending, startTransition] = useTransition();

  const signOutAll = () =>
    startTransition(async () => {
      await signOutEverywhere();
      window.location.href = signedOutHref(studioPath(tenantSlug, "/login"));
    });

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="Studios and sign out"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ink-muted outline-none transition-colors hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-amber-500 sm:min-h-8 sm:min-w-8"
      >
        <ArrowLeftRight className="size-3.5" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-[240px] max-w-[300px] rounded-xl border border-line bg-panel/98 p-1.5 shadow-2xl shadow-scrim/80 backdrop-blur-xl focus:outline-none"
        >
          {entries.length > 1 && (
            <>
              <DropdownMenu.Label className="px-3 pb-1 pt-2 text-[11px] font-mono uppercase tracking-widest text-ink-muted">Switch studio</DropdownMenu.Label>
              {entries.map((entry) => (
                <DropdownMenu.Item key={entry.tenantSlug} asChild>
                  <a href={entry.href} aria-current={entry.current ? "true" : undefined} className={item}>
                    <SwitcherRow entry={entry} />
                  </a>
                </DropdownMenu.Item>
              ))}
              <DropdownMenu.Separator className="my-1 h-px bg-control" />
            </>
          )}
          {themeChoice && (
            <>
              <ThemeSwitch variant="menu" />
              <DropdownMenu.Separator className="my-1 h-px bg-control" />
            </>
          )}
          <DropdownMenu.Item disabled={pending} onSelect={signOutAll} className={`${item} gap-2 text-sm text-ink-soft`}>
            <LogOut className="size-3.5 text-ink-muted" aria-hidden="true" />
            Sign out everywhere
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
