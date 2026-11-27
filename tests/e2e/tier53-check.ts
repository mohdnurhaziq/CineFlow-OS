/**
 * Tier 53, last part: faults found by checking every page in both themes in a browser
 * (scripts/theme/capture.js). Called by tier53-theme.test.ts.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { blend, contrastRatio, themeValues } from "@/lib/theme/contrast";
import { TestHarness } from "./test-harness";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const slash = (p: string) => p.split(path.sep).join("/");
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(p) ? [slash(p)] : [];
  });
}
const SCREENS = () => ["app", "components", "lib"].flatMap(sources).filter((f) => !f.startsWith("components/landing/"));
const lines = (re: RegExp) => SCREENS().flatMap((f) => read(f).split("\n").flatMap((l, i) => (re.test(l) ? [`${f}:${i + 1}`] : [])));

/** How light a colour is, as its contrast against black. */
const lightness = (c: string) => contrastRatio(c, "#000000");

export async function runTier53CheckTests(harness: TestHarness, palette: Record<string, string>) {
  const css = read("app/theme.css");
  const v = themeValues(css, palette);

  await harness.test("T53-CHECK-01: hint text in fields is readable on a light page, and as before on a dark one", async () => {
    harness.assertEqual(v.dark.placeholder, "color-mix(in oklab, currentcolor 50%, transparent)", "Dark: the browser default it has always had");
    harness.assertEqual(v.light.placeholder, "var(--ink-muted)", "Light: the muted text colour, which T53-LIGHT-02 measures");
    harness.assert(/@layer base \{[\s\S]*::placeholder \{\s*color: var\(--placeholder\);/.test(css), "Applied in the base layer, so a field's own hint colour still wins");
  });

  await harness.test("T53-CHECK-02: cards on a light page aren't darker than the page", async () => {
    for (const [theme, values] of [["dark", v.dark], ["light", v.light]] as const)
      harness.assert(lightness(values.sunken!) > lightness(values.page!), `${theme}: a 'sunken' card is lighter than the page`, `${values.sunken} on ${values.page}`);
    harness.assert(lightness(v.light.panel!) >= lightness(v.light.sunken!), "…and no lighter than a panel");
  });

  await harness.test("T53-CHECK-03: tinted panels are pale on a light page, not a dark wash", async () => {
    harness.assertDeepEqual(lines(/(?<![\w-])(?:bg|from|via|to)-(?:[a-z]+)-950(?!\d)/), [], "No near-black tint class");
    const poor: string[] = [];
    for (const hue of ["amber", "blue", "emerald", "indigo", "purple", "red"]) {
      harness.assert(css.includes(`--color-wash-${hue}: var(--wash-${hue});`), `${hue}: has a name`);
      harness.assertEqual(v.dark[`wash-${hue}`], palette[`${hue}-950`], `${hue}: dark is the shade it was`);
      const light = v.light[`wash-${hue}`]!;
      harness.assert(lightness(light) > 14, `${hue}: light is pale`, light);
      // The strongest wash used is 30%, over a white panel or the page.
      for (const surface of [v.light.panel!, v.light.page!]) {
        const behind = blend(light, surface, 0.3);
        for (const ink of ["ink", "ink-muted", `ink-${hue}-200`, `ink-${hue}-300`, `ink-${hue}-400`]) {
          const ratio = contrastRatio(v.light[ink]!, behind);
          if (!(ratio >= 4.5)) poor.push(`${ink} on ${hue} wash over ${surface}: ${ratio.toFixed(2)}`);
        }
      }
    }
    harness.assertDeepEqual(poor, [], "Text on a light wash reaches 4.5:1");
  });

  await harness.test("T53-CHECK-04: coloured text isn't faded", async () => {
    // 30% is only for the decorative sparkle behind the golden-hour times.
    harness.assertDeepEqual(lines(/(?<![\w-])text-ink(?:-[a-z]+)*(?:-\d{3})?\/(?:[4-7]\d)(?!\d)/), [], "No text at under 80% strength");
  });

  await harness.test("T53-CHECK-05: past days on the calendar fade less on a light page", async () => {
    harness.assert(read("components/admin/calendar/month-view.tsx").includes('past && !selected && "opacity-(--faded-day)"'), "The day takes the theme's fade");
    harness.assertEqual(v.dark["faded-day"], "0.5", "Dark: as before");
    harness.assert(Number(v.light["faded-day"]) >= 0.8, "Light: faded less");
    const day = blend(v.light["ink-muted"]!, v.light.panel!, Number(v.light["faded-day"]));
    harness.assert(contrastRatio(day, v.light.panel!) >= 4.5, "A past day's number is still readable", contrastRatio(day, v.light.panel!).toFixed(2));
  });

  await harness.test("T53-CHECK-06: the gallery's job-type list fits a phone", async () => {
    const s = read("components/admin/projects/project-workspace.tsx");
    const select = s.slice(s.lastIndexOf("<select", s.indexOf('<option value="PRODUCTION">')), s.indexOf('<option value="PRODUCTION">'));
    harness.assert(/(?<![\w-])max-w-full(?![\w-])/.test(select) && /(?<![\w-])min-w-0(?![\w-])/.test(select), "It may be narrower than its longest choice", select.slice(0, 300));
  });
}
