/**
 * Tier 53: faults found by the whole-branch review. Called by tier53-theme.test.ts.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { blend, contrastRatio, themeValues } from "@/lib/theme/contrast";
import { TestHarness } from "./test-harness";
import { provideReactGlobal } from "./react-tree";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

export async function runTier53FinalTests(harness: TestHarness, palette: Record<string, string>) {
  await provideReactGlobal();
  const css = read("app/theme.css");
  const v = themeValues(css, palette);

  await harness.test("T53-FINAL-01: a pop-up message's second line and button follow the theme", async () => {
    // The toast library colours these itself for its dark theme (#e8e8e8 text: unreadable on a white toast),
    // and adds its stylesheet after ours, so each rule here must be the more specific one.
    const description = /:root \[data-sonner-toaster\]\[data-sonner-theme\] \[data-sonner-toast\] \[data-description\] \{\s*color: var\(--ink-soft\);/;
    harness.assert(description.test(css), "The second line takes the theme's text colour");
    harness.assert(
      /:root \[data-sonner-toaster\]\[data-sonner-theme\] \{\s*--normal-bg: var\(--panel\);\s*--normal-text: var\(--ink\);\s*--normal-border: var\(--line\);/.test(css),
      "A toast's button takes them too",
    );
    for (const values of [v.dark, v.light]) harness.assert(contrastRatio(values["ink-soft"]!, values.panel!) >= 4.5, "…and reads on the toast");
  });

  await harness.test("T53-FINAL-02: the landing page's loading screen is dark, like the page", async () => {
    const { LandingThemeLock } = await import("@/components/theme/area-theme-marker");
    const at = (pathname: string) => renderToStaticMarkup(createElement(PathnameContext.Provider, { value: pathname }, createElement(LandingThemeLock)));
    harness.assert(at("/").includes("data-theme-lock"), "On the way to the landing page it is locked dark");
    for (const path of ["/login", "/privacy", "/create-studio"]) harness.assertEqual(at(path), "", `${path} takes the person's choice`);
    harness.assert(read("app/(saas)/loading.tsx").includes("<LandingThemeLock />"), "The loading screen carries it");
  });

  await harness.test("T53-FINAL-03: the first-time tour follows the theme", async () => {
    const tour = read("components/onboarding/tour-theme.css");
    const fixed = (tour.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).filter((c) => !["#f59e0b", "#fbbf24"].includes(c.toLowerCase()));
    harness.assertDeepEqual(fixed, [], "Only the amber button keeps a fixed colour");
    for (const [theme, values] of [["dark", v.dark], ["light", v.light]] as const) {
      for (const [ink, on] of [["ink", "raised"], ["ink-muted", "raised"], ["ink-soft", "control"], ["ink-soft", "control-strong"]] as const) {
        harness.assert(tour.includes(`var(--${ink})`) && tour.includes(`var(--${on})`), `The tour uses ${ink} and ${on}`);
        harness.assert(contrastRatio(values[ink]!, values[on]!) >= 4.5, `${theme}: ${ink} on ${on} reads`);
      }
    }
  });

  await harness.test("T53-FINAL-04: a studio colour used as text on its own tint is readable in dark too", async () => {
    const { brandVars } = await import("@/lib/theme/brand");
    const poor: string[] = [];
    for (const colour of ["#f59e0b", "#06b6d4", "#10b981", "#f43f5e", "#8b5cf6", "#ef4444", "#3b82f6", "#0a0a0a", "#777777", "#0000ff", "#fffbe6"]) {
      const b = brandVars(colour);
      const ratio = contrastRatio(b["--brand-ink-dark"], blend(b["--brand"], "#121215", 0.15));
      if (!(ratio >= 4.5)) poor.push(`${colour}: ${ratio.toFixed(2)}`);
    }
    harness.assertDeepEqual(poor, [], "Everything reaches 4.5:1 on its tint over a dark card");
  });
}
