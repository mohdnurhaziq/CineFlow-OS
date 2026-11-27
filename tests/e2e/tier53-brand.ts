/**
 * Tier 53, fifth part: a studio's accent colour stays readable. Called by tier53-theme.test.ts.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { blend, contrastRatio } from "@/lib/theme/contrast";
import { TestHarness } from "./test-harness";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const slash = (p: string) => p.split(path.sep).join("/");
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx$/.test(p) ? [slash(p)] : [];
  });
}

const PRESETS = ["#f59e0b", "#06b6d4", "#10b981", "#f43f5e", "#8b5cf6", "#ef4444", "#3b82f6"]; // sign-up's and Settings'
const AWKWARD = ["#fffbe6", "#0a0a0a", "#777777", "#ffffff", "#000000", "#ffff00", "#0000ff", "#fff", "#1a2", "not-a-colour", "", "#12345"];

export async function runTier53BrandTests(harness: TestHarness) {
  const { readableInk, textOn, brandVars } = await import("@/lib/theme/brand");

  await harness.test("T53-BRAND-01: any accent colour is readable as text and under text, in both themes", async () => {
    const poor: string[] = [];
    for (const colour of [...PRESETS, ...AWKWARD, null, undefined]) {
      const v = brandVars(colour);
      const at = (label: string, ink: string, background: string) => {
        const ratio = contrastRatio(ink, background);
        if (!(ratio >= 4.5)) poor.push(`${JSON.stringify(colour)} ${label}: ${ratio.toFixed(2)}`);
      };
      at("text on a dark card", v["--brand-ink-dark"], "#121215");
      at("text on a white card", v["--brand-ink-light"], "#ffffff");
      at("text on its own tint over the light page", v["--brand-ink-light"], blend(v["--brand"], "#f4f4f5", 0.15));
      at("text on the colour itself", v["--brand-on"], v["--brand"]);
    }
    harness.assertDeepEqual(poor, [], "Everything reaches 4.5:1");
  });

  await harness.test("T53-BRAND-02: dark looks as it did, and the studio's colour is kept", async () => {
    for (const preset of PRESETS) {
      const v = brandVars(preset);
      harness.assertEqual(v["--brand"], preset, `${preset} is the colour used for fills`);
      // As text on its own tint, four presets are under 4.5:1 on dark (violet 3.8), so as text only
      // they are lightened a little. The others are untouched.
      const lightened: Record<string, string> = { "#f43f5e": "#f44764", "#8b5cf6": "#9970f7", "#ef4444": "#f04f4f", "#3b82f6": "#4387f6" };
      harness.assertEqual(v["--brand-ink-dark"], lightened[preset] ?? preset, `${preset} as text on dark`);
      harness.assertEqual(v["--brand-on"], "#000000", `${preset} keeps black text on it`);
    }
    harness.assertEqual(brandVars("#0a0a0a")["--brand-on"], "#ffffff", "A near-black accent gets white text");
    harness.assertEqual(brandVars("#fff")["--brand"], "#ffffff", "A short code works");
    harness.assertEqual(brandVars("not-a-colour")["--brand"], "#f59e0b", "Nonsense falls back to amber");
    harness.assertEqual(brandVars("#F59E0B")["--brand"], "#f59e0b", "Capitals are fine");
    harness.assertEqual(readableInk("#0a0a0a", "#ffffff"), "#0a0a0a", "A colour that already reads is not changed");
    harness.assert(contrastRatio(readableInk("#fffbe6", "#ffffff"), "#ffffff") < 5, "A pale one is darkened no further than needed");
    harness.assertEqual(textOn("#ffffff"), "#000000", "Black on white");
    const css = read("app/theme.css");
    harness.assert(css.includes("@utility text-brand-ink {") && css.includes("var(--if-dark, var(--brand-ink-dark)) var(--if-light, var(--brand-ink-light))"), "The theme picks the text shade");
    harness.assert(css.includes("@utility bg-brand {") && css.includes("@utility text-brand-on {"), "…and the fill and the text on it have names");
    harness.assertEqual((css.match(/--if-dark: initial;/g) ?? []).length, 2, "Dark, and paper, pick the dark shade");
    harness.assertEqual((css.match(/--if-light: initial;/g) ?? []).length, 2, "Both light blocks pick the light shade");
  });

  await harness.test("T53-BRAND-03: no screen puts a studio colour on text, or text on it, without these", async () => {
    // Plain decoration (a dot, a glow, a progress line) may use the colour as it is: how many in each file.
    const DECORATION: Record<string, number> = {
      "components/booking/cinema-stage-indicator.tsx": 1,
      "components/booking/status-legend-bar.tsx": 1,
      "components/showcase/showcase-intro.tsx": 1,
      "components/showcase/showcase-big-slider.tsx": 1,
      "app/(saas)/create-studio/page.tsx": 1,
    };
    const screens = ["app", "components"].flatMap(sources).filter((f) => !f.startsWith("components/landing/"));
    const NAMES = "(?:tenant\\.|formData\\.)?(?:brandColor|accentColor|activeColor)";
    const asText = screens.flatMap((f) =>
      read(f).split("\n").flatMap((l, i) => (new RegExp(`(?<![\\w-])color:\\s*(?:\`\\$\\{)?(?:${NAMES}|"#000")`).test(l) ? [`${f}:${i + 1}`] : [])),
    );
    harness.assertDeepEqual(asText, [], "No raw studio colour as text, and no fixed black on it");
    const fills: Record<string, number> = {};
    for (const f of screens) {
      const n = (read(f).match(new RegExp(`backgroundColor:\\s*(?:${NAMES}|color\\b)(?![\\w}.])`, "g")) ?? []).length;
      if (n) fills[f] = n;
    }
    harness.assertDeepEqual(fills, DECORATION, "A raw fill is only ever decoration");
    const preview = read("components/admin/settings/site-theme-preview.tsx");
    harness.assert(preview.includes("brandVars(brandColor)") && preview.includes("text-brand-on"), "The settings preview shows it the same way");
  });
}
