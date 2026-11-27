/**
 * Tier 53, second part: which theme each page gets. Called by tier53-theme.test.ts.
 */
import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { db } from "@/lib/db";
import { COOKIE_NAME, createSessionToken, type SessionUser } from "@/lib/auth/token";
import { TestHarness } from "./test-harness";
import { provideReactGlobal } from "./react-tree";
import { withRequest } from "./mocks/session";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

/** A signed-in seeded account, as its session carries it. */
export async function seededSession(email: string, tenantSlug: string | null): Promise<SessionUser> {
  const u = await db.user.findFirstOrThrow({ where: { email } });
  return { id: u.id, email: u.email, name: u.name, role: u.role, tenantId: u.tenantId, tenantSlug };
}

/** Runs `fn` as a request from `user` (or a visitor) carrying these extra cookies. */
export function requestWith<T>(user: SessionUser | null, cookies: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  return withRequest(async (jar) => {
    if (user) jar.set(COOKIE_NAME, await createSessionToken(user));
    for (const [name, value] of Object.entries(cookies)) jar.set(name, value);
    return fn();
  });
}

/** The props of the first element of `type` in a returned element tree. */
export function propsOf(node: unknown, type: unknown): Record<string, unknown> | undefined {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = propsOf(child, type);
      if (found) return found;
    }
    return undefined;
  }
  const element = node as { type?: unknown; props?: Record<string, unknown> };
  if (element.type === type) return element.props ?? {};
  return propsOf(element.props?.children, type);
}

export async function runTier53PageTests(harness: TestHarness) {
  await provideReactGlobal();
  const { themeChoiceFrom, siteThemeFrom, themeColor, isPersonalArea, THEME_COOKIE } = await import("@/lib/theme/choice");
  const { ThemeMarker } = await import("@/components/theme/theme-marker");
  const { ThemeChoiceProvider, AreaThemeMarker } = await import("@/components/theme/area-theme-marker");
  const layouts = {
    tenant: await import("@/app/[tenantSlug]/layout"),
    admin: await import("@/app/[tenantSlug]/admin/layout"),
    account: await import("@/app/[tenantSlug]/account/layout"),
    saas: await import("@/app/(saas)/layout"),
  };
  const NotFound = (await import("@/app/not-found")).default;
  const Landing = await import("@/app/(saas)/page");

  const params = () => ({ children: "child" as ReactNode, params: Promise.resolve({ tenantSlug: "lumina-cine" }) });
  const marker = (tree: unknown) => propsOf(tree, ThemeMarker);
  const owner = await seededSession("alex@luminacine.com", "lumina-cine");
  const client = await seededSession("elena@luxurybrand.com", "lumina-cine");

  await harness.test("T53-PAGE-01: an unknown or missing choice is dark", async () => {
    harness.assertEqual(THEME_COOKIE, "cineflow_theme", "The cookie's name");
    harness.assertEqual(themeChoiceFrom("light"), "light", "Light");
    harness.assertEqual(themeChoiceFrom("system"), "system", "Match my device");
    harness.assertEqual(themeChoiceFrom("dark"), "dark", "Dark");
    for (const junk of [undefined, null, "", " ", "blue", "DARK ", "Light"]) harness.assertEqual(themeChoiceFrom(junk), "dark", `${JSON.stringify(junk)} is dark`);
    harness.assertEqual(siteThemeFrom("LIGHT"), "light", "A light website");
    for (const x of [undefined, null, "DARK", "light", "x"]) harness.assertEqual(siteThemeFrom(x), "dark", `${JSON.stringify(x)} is a dark website`);
    harness.assertEqual(themeColor("dark"), "#09090b", "Phone's bar: dark");
    harness.assertEqual(themeColor("light"), "#f4f4f5", "…light");
    harness.assertDeepEqual(
      themeColor("system"),
      [{ media: "(prefers-color-scheme: light)", color: "#f4f4f5" }, { media: "(prefers-color-scheme: dark)", color: "#09090b" }],
      "…or the device's",
    );
  });

  await harness.test("T53-PAGE-02: each page says which theme it takes", async () => {
    const asVisitor = await requestWith(null, { cineflow_theme: "light" }, () => layouts.tenant.default(params()));
    harness.assertEqual(marker(asVisitor)?.site, "dark", "A studio's website takes the studio's theme");
    harness.assertEqual(marker(asVisitor)?.user, undefined, "…not the visitor's own choice");

    const admin = await requestWith(owner, {}, () => layouts.admin.default(params()));
    harness.assertEqual(marker(admin)?.user, "dark", "The admin takes the person's choice: dark until they choose");
    const account = await requestWith(client, { cineflow_theme: "light" }, () => layouts.account.default(params()));
    harness.assertEqual(marker(account)?.user, "light", "So does the client portal");
    const saas = await requestWith(null, { cineflow_theme: "system" }, () => layouts.saas.default({ children: "child" }));
    harness.assertEqual(marker(saas)?.user, "system", "…and CineFlow's own pages");

    harness.assert(marker(NotFound())?.lock === true, "Page not found is always dark");
    harness.assert(marker(await requestWith(null, {}, () => Landing.default()))?.lock === true, "So is the landing page");

    const bar = await requestWith(owner, { cineflow_theme: "light" }, () => layouts.admin.generateViewport());
    harness.assertEqual(bar.themeColor, "#f4f4f5", "The phone's bar follows the admin's theme");
    const siteBar = await layouts.tenant.generateViewport(params());
    harness.assertEqual(siteBar.themeColor, "#09090b", "…and the studio's website theme");
    harness.assertEqual(Landing.viewport.themeColor, "#09090b", "…and stays dark on the landing page");
  });

  await harness.test("T53-PAGE-03: a junk theme cookie gives a whole dark page", async () => {
    for (const junk of ["blue", "DARK ", ""]) {
      const admin = await requestWith(owner, { cineflow_theme: junk }, () => layouts.admin.default(params()));
      harness.assertEqual(marker(admin)?.user, "dark", `${JSON.stringify(junk)} is dark`);
    }
    const span = renderToStaticMarkup(createElement(ThemeMarker, { user: "dark" }));
    harness.assertEqual(span, '<span hidden="" data-theme-user="dark"></span>', "A marker is one hidden element, sent by the server");
    harness.assertEqual(renderToStaticMarkup(createElement(ThemeMarker, { lock: true })), '<span hidden="" data-theme-lock=""></span>', "…and so is the lock");
  });

  await harness.test("T53-PAGE-04: the studio's loading screen doesn't flash the website's theme in the admin", async () => {
    for (const path of ["/lumina-cine/admin", "/lumina-cine/admin/settings", "/admin", "/account/bookings/x", "/lumina-cine/account"])
      harness.assert(isPersonalArea(path), `${path} is the person's own`);
    for (const path of ["/lumina-cine", "/lumina-cine/book", "/", "/book", "/lumina-cine/proposals/account", "/lumina-cine/administer"])
      harness.assert(!isPersonalArea(path), `${path} is the studio's website`);
    const at = (pathname: string) =>
      renderToStaticMarkup(
        createElement(PathnameContext.Provider, { value: pathname }, createElement(ThemeChoiceProvider, { choice: "light", children: createElement(AreaThemeMarker) })),
      );
    harness.assert(at("/lumina-cine/admin").includes('data-theme-user="light"'), "On the way to the admin: the person's choice");
    harness.assertEqual(at("/lumina-cine/book"), "", "On the website: nothing, so the studio's theme stays");
    harness.assert(read("app/[tenantSlug]/loading.tsx").includes("<AreaThemeMarker />"), "The loading screen carries it");
    const tree = await requestWith(null, { cineflow_theme: "light" }, () => layouts.tenant.default(params()));
    harness.assertEqual(propsOf(tree, ThemeChoiceProvider)?.choice, "light", "The studio layout hands the choice down");
  });

  await harness.test("T53-PAGE-05: pop-ups follow the page, and printing stays as it was", async () => {
    const css = read("app/theme.css");
    // Dialogs, menus, date pickers and toasts are drawn at the end of <body>, outside the page's wrapper:
    // the values must sit on <html> itself, and each light selector there must start at html.
    for (const selector of css.slice(0, css.indexOf("@theme")).match(/^\s*html[^,{]*/gm) ?? [])
      harness.assert(/^\s*html:has\(/.test(selector), `${selector.trim()} sets the values on <html>`);
    const layout = read("app/layout.tsx");
    harness.assert(["var(--panel)", "var(--line)", "var(--ink)"].every((v) => layout.includes(v)), "Toast messages use the theme's colours");
    harness.assert(!layout.includes('className="dark"'), "The page isn't marked dark for good");

    const at = css.indexOf("@media print {");
    harness.assert(at > css.indexOf("@media (prefers-color-scheme: light)"), "The print rule comes after the light ones, so it wins");
    const print = css.slice(at, css.indexOf("\n}\n", at));
    for (const selector of [
      'html:has([data-theme-user="light"]):not(:has([data-theme-lock]))',
      'html:has([data-theme-site="light"]):not(:has([data-theme-user])):not(:has([data-theme-lock]))',
      'html:has([data-theme-user="system"]):not(:has([data-theme-lock]))',
    ])
      harness.assert(print.includes(selector), `Printing covers ${selector}`);
    const values = (block: string) => [...block.matchAll(/(color-scheme|--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => `${m[1]}:${m[2]}`);
    const dark = css.slice(css.indexOf(':root,\n[data-theme-scope="dark"] {'), css.indexOf("\n}\n"));
    harness.assert(values(dark).length > 80, "The dark values are read");
    harness.assertDeepEqual(values(print), values(dark), "Paper gets exactly the dark values, as before");
  });
}
