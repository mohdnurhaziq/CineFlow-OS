"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AccessMap } from "@/lib/auth/access";
import type { PlanFeature } from "@/lib/billing/plans";
import { visibleNavItems, type AdminNavEntry, type NavBadge } from "@/components/admin/admin-nav-items";
import { studioPath } from "@/lib/domain-name";
import { bringIntoView, moreToScroll, showFocusedItem } from "@/lib/ui/side-scroll";
import { FOCUS_OUTLINE } from "@/lib/ui/focus";

interface AdminNavBarProps {
  tenantSlug: string;
  /** What this person may open: items below their level are hidden. */
  access: AccessMap;
  /** The studio owner (or super-admin): Settings is theirs alone. */
  isOwner: boolean;
  pendingVerificationCount: number;
  /** Print orders paid (or free) and waiting for the studio to start. */
  newPrintOrderCount?: number;
  /** Features the studio's plan lacks: their menu items get a lock (they still open, to show how to upgrade). */
  lockedFeatures?: PlanFeature[];
}

type NavGroup = Extract<AdminNavEntry, { kind: "group" }>;

/** How far in from an edge the swiping row fades, in pixels (2rem in the gradient below). */
const FADE = 32;

const topLinkClass = (active: boolean) =>
  cn(
    "flex shrink-0 items-center gap-1.5 px-3 py-1.5 max-sm:min-h-11 rounded-lg text-xs font-mono transition-all border whitespace-nowrap",
    FOCUS_OUTLINE,
    active
      ? "bg-amber-500/15 text-ink-amber-400 border-amber-500/30 font-semibold shadow-sm shadow-amber-500/10"
      : "text-ink-muted hover:text-ink hover:bg-control/60 border-transparent"
  );

export function AdminNavBar({ tenantSlug, access, isOwner, pendingVerificationCount, newPrintOrderCount = 0, lockedFeatures = [] }: AdminNavBarProps) {
  const isLocked = (feature?: PlanFeature) => !!feature && lockedFeatures.includes(feature);
  const pathname = usePathname();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const entries = useMemo(() => visibleNavItems(tenantSlug, access, isOwner), [tenantSlug, access, isOwner]);
  const badgeOf = (badge: NavBadge | undefined): number | null => {
    const n = badge === "printOrders" ? newPrintOrderCount : badge === "verification" ? pendingVerificationCount : 0;
    return n > 0 ? n : null;
  };
  // A group's badge counts what its visible items show.
  const groupBadge = (group: NavGroup): number | null => {
    const n = group.items.reduce((sum, sub) => sum + (badgeOf(sub.badge) ?? 0), 0);
    return n > 0 ? n : null;
  };
  const isActive = (href: string, exact = false) => pathname === href || (!exact && pathname.startsWith(href + "/"));

  /** What a sub-menu link says to screen readers: the page itself, or the section the page is in. */
  const currentAs = (href: string) => (pathname === href ? "page" : isActive(href) ? "true" : undefined);

  // The group the current page belongs to, for the one-click bar below the menu.
  const activeDomain =
    entries.find((e): e is NavGroup => e.kind === "group" && e.items.some((item) => isActive(item.href))) ?? null;

  // On a phone the menu is one row that swipes: bring the open page into view, and note which
  // sides have more, to fade them.
  const rowRef = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ before: false, after: false });
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      const next = moreToScroll({ scrollLeft: row.scrollLeft, viewWidth: row.clientWidth, scrollWidth: row.scrollWidth });
      setMore((was) => (was.before === next.before && was.after === next.after ? was : next));
    };
    const open = row.querySelector<HTMLElement>('[aria-current="page"], [data-active="true"]');
    if (open) bringIntoView(row, open, FADE);
    measure();
    row.addEventListener("scroll", measure, { passive: true });
    const resized = new ResizeObserver(measure);
    resized.observe(row);
    return () => {
      row.removeEventListener("scroll", measure);
      resized.disconnect();
    };
  }, [pathname, entries]);
  const fade = more.before || more.after ? `linear-gradient(to right, ${more.before ? "transparent, black 2rem" : "black"}, ${more.after ? "black calc(100% - 2rem), transparent" : "black"})` : undefined;

  return (
    <div className="space-y-2">
      {/* Primary Clean Navigation Bar. The padding on a phone keeps focus outlines inside the scrolling row. */}
      <nav
        ref={rowRef}
        aria-label="Studio admin sections"
        className="relative flex items-center gap-1.5 sm:flex-wrap max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:-mx-1 max-sm:p-1 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden"
        style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
        onFocus={(event) => showFocusedItem(event.currentTarget, event.target as HTMLElement, FADE)}
      >
        {entries.map((entry) => {
          if (entry.kind === "link") {
            // The team also sees this menu on a single proposal, which lives outside the console.
            const active =
              isActive(entry.href, entry.id === "overview") || (entry.id === "proposals" && pathname.startsWith(studioPath(tenantSlug, "/proposals/")));
            const LinkIcon = entry.icon;
            return (
              <Link
                key={entry.id}
                href={entry.href}
                data-tour={entry.tour}
                aria-current={active ? "page" : undefined}
                className={topLinkClass(active)}
              >
                <LinkIcon className={cn("size-3.5", active ? "text-ink-amber-400" : "text-ink-muted")} />
                <span>{entry.label}</span>
                {isLocked(entry.feature) && <Lock className="size-3 text-ink-muted" aria-label="Not on your plan" />}
              </Link>
            );
          }

          const domain = entry;
          const isDomainActive = activeDomain?.id === domain.id;
          const badge = groupBadge(domain);
          const DomainIcon = domain.icon;
          const isOpen = openDropdown === domain.id;

          return (
            <DropdownMenu.Root
              key={domain.id}
              open={isOpen}
              onOpenChange={(open) => setOpenDropdown(open ? domain.id : null)}
            >
              <DropdownMenu.Trigger
                data-tour={`nav-${domain.id}`}
                data-active={isDomainActive ? "true" : undefined}
                className={cn(
                  "group flex shrink-0 items-center gap-1.5 px-3 py-1.5 max-sm:min-h-11 rounded-lg text-xs font-mono transition-all border select-none whitespace-nowrap",
                  FOCUS_OUTLINE,
                  isDomainActive
                    ? "bg-amber-500/15 text-ink-amber-400 border-amber-500/30 font-semibold shadow-sm shadow-amber-500/10"
                    : "text-ink-muted hover:text-ink hover:bg-control/60 border-transparent"
                )}
              >
                <DomainIcon className={cn("size-3.5", isDomainActive ? "text-ink-amber-400" : "text-ink-muted")} />
                <span>{domain.label}</span>
                {badge !== null && (
                  <span className="px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-amber-500 text-on-accent ml-0.5">
                    {badge}
                  </span>
                )}
                <ChevronDown
                  className={cn(
                    "size-3 text-ink-muted transition-transform duration-200 ml-0.5",
                    isOpen && "rotate-180 text-ink-amber-400"
                  )}
                />
              </DropdownMenu.Trigger>

              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={8}
                  className="z-50 min-w-[270px] max-w-[320px] rounded-xl border border-line bg-panel/98 backdrop-blur-xl p-1.5 shadow-2xl shadow-scrim/80 animate-in fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 focus:outline-none"
                >
                  <div className="px-2.5 py-1 text-[11px] font-mono uppercase tracking-wider text-ink-muted border-b border-line/80 mb-1 flex items-center justify-between">
                    <span>{domain.label}</span>
                    <span className="text-[11px] text-ink-muted lowercase">{domain.items.length} tools</span>
                  </div>

                  <div className="space-y-0.5">
                    {domain.items.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive = isActive(sub.href);
                      const subBadge = badgeOf(sub.badge);

                      return (
                        <DropdownMenu.Item asChild key={sub.href}>
                          <Link
                            href={sub.href}
                            aria-current={currentAs(sub.href)}
                            onClick={() => setOpenDropdown(null)}
                            className={cn(
                              "flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer outline-none",
                              isSubActive
                                ? "bg-amber-500/10 text-ink font-medium border border-amber-500/20"
                                : "text-ink-mid hover:text-ink hover:bg-control/80 focus:bg-control/80 border border-transparent"
                            )}
                          >
                            <div
                              className={cn(
                                "size-7 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 border",
                                isSubActive
                                  ? "bg-amber-500/20 border-amber-500/40 text-ink-amber-400"
                                  : "bg-control/80 border-line-strong/60 text-ink-muted"
                              )}
                            >
                              <SubIcon className="size-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-ink tracking-tight">{sub.label}</span>
                                {isLocked(sub.feature) && <Lock className="size-3 text-ink-muted inline ml-1.5" aria-label="Not on your plan" />}
                                {subBadge !== null && (
                                  <span className="px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-amber-500 text-on-accent">
                                    {subBadge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-ink-muted line-clamp-1 mt-0.5 font-sans">
                                {sub.description}
                              </p>
                            </div>
                          </Link>
                        </DropdownMenu.Item>
                      );
                    })}
                  </div>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          );
        })}
      </nav>

      {/* Contextual Sub-Domain 1-Click Bar (Shown when inside Production, Finance, or Catalog) */}
      {activeDomain && (
        <div className="flex items-center gap-1 py-1 px-1 -mx-1 border-t border-line/50 overflow-x-auto scrollbar-none">
          <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted mr-1.5 flex-shrink-0">
            {activeDomain.label}:
          </span>
          <div className="flex items-center gap-1">
            {activeDomain.items.map((sub) => {
              const SubIcon = sub.icon;
              const isSubActive = isActive(sub.href);
              const subBadge = badgeOf(sub.badge);

              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  aria-current={currentAs(sub.href)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 max-sm:min-h-11 rounded-md text-xs font-mono transition-all border whitespace-nowrap",
                    FOCUS_OUTLINE,
                    isSubActive
                      ? "bg-control text-ink-amber-400 border-line-strong font-semibold shadow-xs"
                      : "text-ink-muted hover:text-ink-soft hover:bg-raised border-transparent"
                  )}
                >
                  <SubIcon className={cn("size-3", isSubActive ? "text-ink-amber-400" : "text-ink-muted")} />
                  <span>{sub.label}</span>
                  {isLocked(sub.feature) && <Lock className="size-3 text-ink-muted" aria-label="Not on your plan" />}
                  {subBadge !== null && (
                    <span className="px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-amber-500 text-on-accent">
                      {subBadge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
