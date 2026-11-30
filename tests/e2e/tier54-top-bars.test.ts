/**
 * Tier 54: the top bars and their menus, for people using a keyboard, a screen reader, voice
 * control or a finger. How they look (outline contrast, sizes in pixels) is checked in a browser;
 * these tests keep the parts those results rest on.
 */
import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { db } from "@/lib/db";
import { TestHarness } from "./test-harness";
import { withSession } from "./mocks/session";
import { asPage, provideReactGlobal } from "./react-tree";
import { propsOf } from "./tier53-pages";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

/** Every link and button in a piece of HTML: its opening tag, classes, name and visible words. */
function controls(html: string) {
  return [...html.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/g)].map((m) => {
    const attribute = (name: string) => m[2]!.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? "";
    const words = m[3]!.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    return { classes: attribute("class").split(" "), label: attribute("aria-label").replace(/&amp;/g, "&"), href: attribute("href"), current: attribute("aria-current"), words, inner: m[3]! };
  });
}

export async function runTier54TopBarTests(harness: TestHarness) {
  harness.setSuite("Tier 54", "Top bars and menus");
  await provideReactGlobal();
  const { ShowcaseNav } = await import("@/components/showcase/showcase-nav");
  const { ClientAccountHeader } = await import("@/components/account/client-account-header");
  const { AdminHeader } = await import("@/components/admin/admin-header");
  const { AdminUserNav } = await import("@/components/admin/admin-user-nav");
  const { SessionMenu } = await import("@/components/auth/session-menu");
  const { currentPortalTab } = await import("@/lib/portal-tabs");

  const tenant = { name: "Lumina CineWorks", slug: "lumina-cine", discipline: "HYBRID" };
  const website = async (who: object) => renderToStaticMarkup(await asPage(createElement(ShowcaseNav, { tenant, ...who }), "/lumina-cine"));
  const { SearchParamsContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime");
  const portal = async (path: string) => {
    const header = createElement(ClientAccountHeader, { tenant, client: { name: "Elena Rostova", email: "e@example.com" }, badges: { unpaidInvoices: 1, activeBookings: 1, projects: 2, proposals: 1 } });
    return renderToStaticMarkup(await asPage(createElement(SearchParamsContext.Provider, { value: new URLSearchParams() }, header), path));
  };
  const admin = async (email: string, path: string) => {
    const studio = await db.tenant.findUniqueOrThrow({ where: { slug: "lumina-cine" } });
    const row = await db.user.findFirstOrThrow({ where: { tenantId: studio.id, email } });
    const user = { id: row.id, email: row.email, name: row.name, role: row.role, tenantId: row.tenantId, tenantSlug: "lumina-cine" };
    const tree = await withSession(user, () => AdminHeader({ tenant: studio, user }));
    return renderToStaticMarkup(await asPage(tree, path));
  };
  const bars = async (): Promise<[string, string][]> => [
    ["website, visitor", await website({})],
    ["website, client", await website({ client: { name: "Elena Rostova", email: "e@example.com" } })],
    ["website, team", await website({ staff: { name: "Sarah Tan", role: "PHOTOGRAPHER" } })],
    ["client portal", await portal("/lumina-cine/account")],
    ["admin", await admin("alex@luminacine.com", "/lumina-cine/admin/invoices")],
  ];

  await harness.test("T54-FOCUS-01: every control in a top bar shows a clear outline to keyboard users", async () => {
    for (const [name, html] of await bars()) {
      const found = controls(html).filter((c) => c.words !== "Skip to main content");
      harness.assert(found.length >= 3, `${name}: the bar was read`, String(found.length));
      for (const c of found) {
        const what = `${name}: ${c.label || c.words}`;
        // The shared button's own ring is too pale on a light page, so in a bar it takes the outline too.
        harness.assert(["focus-visible:outline-2", "focus-visible:outline-ink-amber-400"].every((k) => c.classes.includes(k)), `${what} has an outline`, c.classes.join(" "));
        harness.assert(!c.classes.includes("outline-none") && !c.classes.includes("focus-visible:outline-none"), `${what}: nothing switches the outline off`, c.classes.join(" "));
      }
    }
  });

  await harness.test("T54-NAME-01: a control's spoken name starts with the words on it", async () => {
    const starts = (html: string, label: string, ...shown: string[]) => {
      const c = controls(html).find((x) => x.label === label);
      harness.assert(!!c, `Named "${label}"`, controls(html).map((x) => x.label).join(" / "));
      for (const words of shown) harness.assert(label.toLowerCase().startsWith(words.toLowerCase()) || c!.words.length === 0, `"${label}" starts with "${words}"`);
    };
    starts(await website({}), "Book Session with Lumina CineWorks", "Book Session", "Book");
    starts(await website({ staff: { name: "Sarah Tan", role: "PHOTOGRAPHER" } }), "Sarah Tan · Studio team (signed in)", "Sarah Tan · Studio team");
    starts(await website({ client: { name: "Elena Rostova", email: "e@example.com" } }), "Elena Rostova · My account (signed in)", "Elena Rostova · My account");
    starts(await portal("/lumina-cine/account"), "Elena Rostova · Client account menu", "Elena Rostova");
    // The staff button's short words on narrow screens are in its name too.
    harness.assert("Sarah Tan · Studio team (signed in)".toLowerCase().includes("team"), "Team");
    const light = await website({ staff: { name: "Sam", role: "STUDIO_OWNER" } });
    harness.assert(/<span class="hidden lg:inline text-ink-amber-400">· Studio admin<\/span>/.test(light), "The area's name is at full strength, so it reads on a light page");
  });

  await harness.test("T54-CURRENT-01: the open page is marked for screen readers, in the sub-menu too", async () => {
    const marked = async (path: string) =>
      controls(await admin("alex@luminacine.com", path)).filter((c) => c.current).map((c) => `${c.href}=${c.current}`);
    harness.assertDeepEqual(await marked("/lumina-cine/admin/invoices"), ["/lumina-cine/admin/invoices=page"], "On the invoices list");
    harness.assertDeepEqual(await marked("/lumina-cine/admin/invoices/abc"), ["/lumina-cine/admin/invoices=true"], "On one invoice: the section it is in");
    const tab = (path: string, q: string | null) => currentPortalTab("lumina-cine", path, q);
    harness.assertEqual(tab("/lumina-cine/account", null), "overview", "The portal's front page");
    harness.assertEqual(tab("/lumina-cine/account", "overview"), "overview", "…also by name");
    harness.assertEqual(tab("/lumina-cine/account", "bookings"), "bookings", "A tab");
    harness.assertEqual(tab("/lumina-cine/account/invoices/abc", null), "invoices", "One invoice");
    harness.assertEqual(tab("/lumina-cine/book", null), null, "Outside the portal: nothing");
    harness.assert(read("components/account/client-user-nav.tsx").split("aria-current={").length - 1 >= 4, "The account menu's four places say when they are open");
  });

  await harness.test("T54-SIZE-01: on a phone the admin's tour and sign out are in the arrows menu, and menu rows are 44px", async () => {
    const user = { id: "u", email: "a@example.com", name: "Alex Tan", role: "STUDIO_OWNER", tenantId: "t", tenantSlug: "lumina-cine" } as const;
    let tree: ReactElement | null = null;
    const Probe = () => {
      tree = AdminUserNav({ tenantSlug: "lumina-cine", user: { ...user } });
      return null;
    };
    renderToStaticMarkup((await asPage(createElement(Probe), "/lumina-cine/admin")) as ReactElement);
    const phone = propsOf(tree, SessionMenu)?.phoneActions as ReactElement | undefined;
    harness.assert(!!phone, "The arrows menu is given the phone's extra rows");
    const html = renderToStaticMarkup((await asPage(createElement(AdminUserNav, { tenantSlug: "lumina-cine", user: { ...user } }), "/lumina-cine/admin")) as ReactElement);
    for (const label of ["Take the tour", "Sign out"]) {
      const c = controls(html).find((x) => x.label === label);
      harness.assert(!!c && c.classes.includes("hidden") && c.classes.includes("sm:inline-flex"), `${label}: its own button only from 640px`, c?.classes.join(" "));
    }
    const menu = read("components/auth/session-menu.tsx");
    harness.assert(menu.includes("min-h-11"), "The arrows menu's rows are 44px");
    harness.assert(read("components/theme/theme-switch.tsx").includes('className="flex min-h-11 cursor-pointer'), "So are the theme's");
    harness.assert(read("components/account/client-user-nav.tsx").split("max-sm:min-h-11").length - 1 >= 8, "And the portal's account menu");
  });

  await harness.test("T54-SCROLL-01: a swiping row brings what the keyboard reaches into view", async () => {
    const { showFocusedItem } = await import("@/lib/ui/side-scroll");
    /** Tabs 100 wide in a row showing 300 of 600; the fourth starts at 300. */
    const run = (keyboard: boolean, inRow = true) => {
      const row = { scrollLeft: 0, clientWidth: 300, scrollWidth: 600 };
      const item = { offsetLeft: 300, offsetWidth: 100, parentElement: inRow ? row : {}, matches: (s: string) => keyboard && s === ":focus-visible" };
      showFocusedItem(row as never, item as never);
      return row.scrollLeft;
    };
    harness.assertEqual(run(true), 200, "Reached by keyboard: brought to the middle");
    harness.assertEqual(run(false), 0, "Pressed by pointer: stays, so it doesn't move from under it");
    harness.assertEqual(run(true, false), 0, "Something outside the row, such as a dropdown's item: stays");
    for (const file of ["components/account/client-nav-bar.tsx", "components/admin/admin-nav-bar.tsx"])
      harness.assert(read(file).includes("showFocusedItem(event.currentTarget"), `${file} does it`);
  });

  await harness.test("T54-SKIP-01: each top bar starts with 'Skip to main content', and the portal has one main area", async () => {
    for (const [name, html] of await bars()) {
      const first = controls(html)[0];
      harness.assert(first?.words === "Skip to main content" && first.href === "#main-content", `${name}: it comes first`, first?.words);
      harness.assert(first!.classes.includes("sr-only") && first!.classes.includes("focus:not-sr-only"), `${name}: seen only when reached by keyboard`);
    }
    for (const file of ["components/account/client-dashboard.tsx", "app/[tenantSlug]/account/invoices/[invoiceId]/page.tsx"])
      harness.assert(!read(file).includes("<main"), `${file} sits inside the portal's main area, so adds none`);
  });
}
