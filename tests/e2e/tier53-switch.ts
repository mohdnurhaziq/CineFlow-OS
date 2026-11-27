/**
 * Tier 53, third part: the person's own choice. Called by tier53-theme.test.ts.
 */
import { readFileSync } from "node:fs";
import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { APP_BASE_DOMAIN } from "@/lib/domain-name";
import { TestHarness } from "./test-harness";
import { provideReactGlobal } from "./react-tree";
import { propsOf, requestWith } from "./tier53-pages";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

export async function runTier53SwitchTests(harness: TestHarness) {
  await provideReactGlobal();
  const { themeCookieString } = await import("@/lib/theme/choice");
  const { ThemeSwitch } = await import("@/components/theme/theme-switch");
  const { ThemeChoiceProvider } = await import("@/components/theme/area-theme-marker");
  const { SessionMenu } = await import("@/components/auth/session-menu");
  const DropdownMenu = await import("@radix-ui/react-dropdown-menu");

  /** Renders `child` as a page at `pathname` would, for someone whose saved choice is `choice`. */
  const page = (pathname: string, choice: "dark" | "light" | "system", child: ReactNode) =>
    renderToStaticMarkup(
      createElement(
        AppRouterContext.Provider,
        { value: { refresh() {}, push() {}, replace() {}, back() {}, forward() {}, prefetch() {} } as never },
        createElement(PathnameContext.Provider, { value: pathname }, createElement(ThemeChoiceProvider, { choice, children: child })),
      ),
    );
  /** The radio (or menu radio) that is marked, by its words. */
  const marked = (html: string) =>
    [...html.matchAll(/(?:aria-checked="true"[^>]*>|checked=""[^>]*\/?>)(?:\s|<[^>]+>)*([A-Za-z ]+)/g)].map((m) => m[1]!.trim());

  await harness.test("T53-SWITCH-01: the choice is kept in a cookie that goes where the sign-in goes", async () => {
    harness.assertEqual(themeCookieString("light", "localhost:3000"), "cineflow_theme=light; path=/; max-age=31536000; samesite=lax", "This browser, a year");
    harness.assertEqual(themeCookieString("dark", "localhost:3000", true), "cineflow_theme=dark; path=/; max-age=31536000; samesite=lax; secure", "Secure on https");
    const saved = process.env.NEXT_PUBLIC_STUDIO_SUBDOMAINS;
    process.env.NEXT_PUBLIC_STUDIO_SUBDOMAINS = "true";
    try {
      for (const host of [APP_BASE_DOMAIN, `lumina-cine.${APP_BASE_DOMAIN}`])
        harness.assert(themeCookieString("system", host).endsWith(`; domain=${APP_BASE_DOMAIN}`), `${host} shares one choice`);
      harness.assert(!themeCookieString("system", "studio.example.com").includes("domain="), "A studio's own domain keeps its own");
    } finally {
      if (saved === undefined) delete process.env.NEXT_PUBLIC_STUDIO_SUBDOMAINS;
      else process.env.NEXT_PUBLIC_STUDIO_SUBDOMAINS = saved;
    }
  });

  await harness.test("T53-SWITCH-02: three choices under 'Theme', the saved one marked", async () => {
    const footer = page("/privacy", "light", createElement(ThemeSwitch, { variant: "footer" }));
    for (const word of ["Theme", "Dark", "Light", "Match my device"]) harness.assert(footer.includes(word), `The footer says ${word}`);
    harness.assertEqual((footer.match(/type="radio"/g) ?? []).length, 3, "Three radios");
    harness.assertDeepEqual(marked(footer), ["Light"], "The saved choice is marked");
    harness.assert((footer.match(/min-h-1[01]/g) ?? []).length >= 3, "Each is at least 40px high");

    const menu = page(
      "/lumina-cine/admin",
      "system",
      createElement(DropdownMenu.Root, { open: true }, createElement(DropdownMenu.Content, { forceMount: true }, createElement(ThemeSwitch, { variant: "menu" }))),
    );
    for (const word of ["Theme", "Dark", "Light", "Match my device"]) harness.assert(menu.includes(word), `The menu says ${word}`);
    harness.assertEqual((menu.match(/role="menuitemradio"/g) ?? []).length, 3, "Three menu radios");
    harness.assertDeepEqual(marked(menu), ["Match my device"], "The saved choice is marked");
    harness.assert((menu.match(/min-h-1[01]/g) ?? []).length >= 3, "Each is at least 40px high");
  });

  await harness.test("T53-SWITCH-03: it is in the account menus and CineFlow's footer, not on studios' pages or the landing page", async () => {
    const treeOf = (themeChoice?: boolean) => {
      let tree: ReactElement | null = null;
      const Probe = () => {
        tree = SessionMenu({ tenantSlug: "lumina-cine", entries: [], themeChoice });
        return null;
      };
      page("/lumina-cine/admin", "dark", createElement(Probe));
      return tree;
    };
    harness.assert(propsOf(treeOf(true), ThemeSwitch)?.variant === "menu", "The account menu has it when asked");
    harness.assert(propsOf(treeOf(), ThemeSwitch) === undefined, "…and only then");
    for (const file of ["components/admin/admin-user-nav.tsx", "components/account/client-user-nav.tsx"])
      harness.assert(/<SessionMenu [^>]*themeChoice/.test(read(file)), `${file} asks for it`);
    harness.assert(!read("components/account/client-account-menu.tsx").includes("themeChoice"), "The menu on studios' public pages doesn't");

    harness.assert(read("components/saas/saas-footer.tsx").includes('<ThemeSwitch variant="footer" />'), "CineFlow's footer has it");
    harness.assertEqual(page("/", "dark", createElement(ThemeSwitch, { variant: "footer" })), "", "Not on the landing page");
    const saas = await import("@/app/(saas)/layout");
    const tree = await requestWith(null, { cineflow_theme: "system" }, () => saas.default({ children: "child" }));
    harness.assertEqual(propsOf(tree, ThemeChoiceProvider)?.choice, "system", "CineFlow's pages know the saved choice");
  });

  await harness.test("T53-SWITCH-04: the whole page changes at once, with no colour animations on the way", async () => {
    const { applyThemeChoice } = await import("@/lib/theme/apply");
    const log: string[] = [];
    const frames: (() => void)[] = [];
    const style = { textContent: "", remove: () => log.push("animations back on") };
    const marker = { setAttribute: (name: string, value: string) => log.push(`${name}=${value}`) };
    const doc = {
      createElement: () => style,
      head: { appendChild: () => log.push("animations off") },
      body: {},
      querySelectorAll: (selector: string) => (selector === "[data-theme-user]" ? [marker, marker] : []),
    };
    const win = {
      getComputedStyle: () => {
        log.push("styles worked out");
        return { color: "" };
      },
      requestAnimationFrame: (next: () => void) => frames.push(next),
    };
    applyThemeChoice("light", doc as never, win as never);
    harness.assertDeepEqual(log, ["animations off", "data-theme-user=light", "data-theme-user=light", "styles worked out"], "Off, then every marker changes, then the new colours are worked out");
    harness.assert(/transition:\s*none\s*!important/.test(style.textContent) && style.textContent.includes("*::before") && style.textContent.includes("*::after"), "Nothing animates, pseudo-elements too", style.textContent);
    frames.shift()?.();
    harness.assert(!log.includes("animations back on"), "Not before the new colours have been shown");
    frames.shift()?.();
    harness.assertEqual(log.at(-1), "animations back on", "Hover animations return straight after");
    harness.assert(read("components/theme/theme-switch.tsx").includes("applyThemeChoice(next, document, window)"), "The switch uses it");
  });
}
