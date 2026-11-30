/**
 * Tier 53, fourth part: the studio's website theme. Called by tier53-theme.test.ts.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { db } from "@/lib/db";
import { updateStudioSettings } from "@/lib/actions/admin-settings";
import { UpdateStudioSettingsSchema } from "@/lib/validations/admin-settings";
import { TestHarness } from "./test-harness";
import { provideReactGlobal } from "./react-tree";
import { withSession } from "./mocks/session";
import { propsOf, requestWith, seededSession } from "./tier53-pages";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

export async function runTier53SiteTests(harness: TestHarness) {
  await provideReactGlobal();
  const { SiteThemePreview } = await import("@/components/admin/settings/site-theme-preview");
  const { ThemeMarker } = await import("@/components/theme/theme-marker");
  const tenantLayout = await import("@/app/[tenantSlug]/layout");

  const lumina = () => db.tenant.findUniqueOrThrow({ where: { slug: "lumina-cine" } });
  const themeOf = async () => (await lumina()).siteTheme;
  const params = () => ({ children: "child", params: Promise.resolve({ tenantSlug: "lumina-cine" }) });

  await harness.test("T53-SITE-01: every studio's website is dark until its owner chooses", async () => {
    const seeded = await db.tenant.findMany({ where: { slug: { in: ["lumina-cine", "apex-media"] } }, select: { siteTheme: true } });
    harness.assertDeepEqual(seeded.map((t) => t.siteTheme), ["DARK", "DARK"], "The demo studios");
    const fresh = await db.tenant.create({ data: { name: "Theme Test Studio", slug: `theme-test-${Date.now()}` } });
    harness.assertEqual(fresh.siteTheme, "DARK", "A new studio");
    await db.tenant.delete({ where: { id: fresh.id } });
    const sql = read("prisma/migrations/20261128090000_site_theme/migration.sql");
    harness.assert(/ADD COLUMN "siteTheme" TEXT NOT NULL DEFAULT 'DARK'/.test(sql), "Existing studios get dark from the database change");
    harness.assert(!/DROP|DELETE|UPDATE/i.test(sql), "…which only adds");
  });

  await harness.test("T53-SITE-02: the owner chooses, nobody else can, and the website follows", async () => {
    const t = await lumina();
    const owner = await seededSession("alex@luminacine.com", "lumina-cine");
    const base = { tenantId: t.id, tenantSlug: "lumina-cine" };
    try {
      for (const email of ["liam@luminacine.com", "sarah@luminacine.com", "david@apexmedia.com", "elena@luxurybrand.com"]) {
        const who = await seededSession(email, null);
        const refused = await withSession(who, () => updateStudioSettings({ ...base, siteTheme: "LIGHT" }));
        harness.assert(!refused.success, `${email} is refused`, JSON.stringify(refused));
      }
      harness.assert(!(await withSession(null, () => updateStudioSettings({ ...base, siteTheme: "LIGHT" }))).success, "So is a visitor");
      harness.assertEqual(await themeOf(), "DARK", "Nothing changed");

      const bad = UpdateStudioSettingsSchema.safeParse({ ...base, siteTheme: "BLUE" });
      harness.assert(!bad.success, "Only Dark or Light is accepted");
      const sent = await withSession(owner, () => updateStudioSettings({ ...base, siteTheme: "BLUE" as never }));
      harness.assert(!sent.success && (await themeOf()) === "DARK", "…by the save too");

      const saved = await withSession(owner, () => updateStudioSettings({ ...base, siteTheme: "LIGHT" }));
      harness.assert(saved.success === true, "The owner saves Light", JSON.stringify(saved));
      harness.assertEqual(await themeOf(), "LIGHT", "It is kept");
      await withSession(owner, () => updateStudioSettings({ ...base, tagline: t.tagline }));
      harness.assertEqual(await themeOf(), "LIGHT", "Saving another setting leaves it alone");

      const tree = await requestWith(null, {}, () => tenantLayout.default(params()));
      harness.assertEqual(propsOf(tree, ThemeMarker)?.site, "light", "The studio's website is light");
      harness.assertEqual((await tenantLayout.generateViewport(params())).themeColor, "#f4f4f5", "…and so is the phone's bar");
      const dark = await requestWith(null, {}, () => tenantLayout.default({ children: "child", params: Promise.resolve({ tenantSlug: "apex-media" }) }));
      harness.assertEqual(propsOf(dark, ThemeMarker)?.site, "dark", "Another studio's stays dark");
    } finally {
      await db.tenant.update({ where: { id: t.id }, data: { siteTheme: "DARK" } });
    }
  });

  await harness.test("T53-SITE-03: the setting shows the logo on the chosen theme before it is saved", async () => {
    const show = (theme: "DARK" | "LIGHT") =>
      renderToStaticMarkup(createElement(SiteThemePreview, { theme, name: "Lumina CineWorks", logoUrl: "/uploads/logos/lumina-logo.svg", brandColor: "#f59e0b" }));
    for (const [theme, scope] of [["LIGHT", "light"], ["DARK", "dark"]] as const) {
      const out = show(theme);
      harness.assert(out.includes(`data-theme-scope="${scope}"`), `${theme}: the preview is ${scope} whatever the admin's theme`);
      harness.assert(out.includes('src="/uploads/logos/lumina-logo.svg"') && out.includes("Lumina CineWorks"), `${theme}: logo and name`);
      harness.assert(out.includes("Check your logo here: a white logo can disappear on a light page."), `${theme}: the warning`);
      harness.assert(out.indexOf("Check your logo here") > out.lastIndexOf("data-theme-scope"), "…in the page's own colours, outside the preview");
    }
    const noLogo = renderToStaticMarkup(createElement(SiteThemePreview, { theme: "LIGHT", name: "Nova", logoUrl: "", brandColor: "#06b6d4" }));
    harness.assert(!noLogo.includes("<img") && noLogo.includes(">N<"), "With no logo, the studio's first letter");
  });

  await harness.test("T53-SITE-04: the settings screen and the manual say 'Website theme'", async () => {
    const tab = read("components/admin/settings/studio-tab.tsx");
    harness.assert(tab.includes("Website theme") && tab.includes("<SiteThemePreview"), "The field with its preview");
    harness.assert(tab.includes("Your logo and accent colour on your public pages and emails, and your website's theme."), "The section says so");
    harness.assert(/siteTheme: v\.siteTheme/.test(tab), "Save sends it");
    const manual = read("app/[tenantSlug]/admin/manual/settings-and-team/page.tsx");
    harness.assert(manual.includes(">Website theme</Ui>"), "The manual explains the setting");
    harness.assert(manual.includes("Match my device") && manual.includes("<Ui>Theme</Ui> button") && !manual.includes("Studios and sign out"), "…and where each person picks their own theme");
  });
}
