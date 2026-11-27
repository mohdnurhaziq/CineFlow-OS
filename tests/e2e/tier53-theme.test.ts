/**
 * Tier 53: light and dark themes
 * - Screens name colours by what they are for; app/theme.css gives each name its value
 * - The codemod that moved the raw classes over, and the guard that keeps them out
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { TestHarness } from "./test-harness";
import { transform } from "../../scripts/theme/codemod.mjs";
import { blend, contrastRatio, themeValues } from "@/lib/theme/contrast";
import { runTier53PageTests } from "./tier53-pages";
import { runTier53SwitchTests } from "./tier53-switch";
import { runTier53SiteTests } from "./tier53-site";
import { runTier53BrandTests } from "./tier53-brand";
import { runTier53KeepTests } from "./tier53-keep";
import { runTier53CheckTests } from "./tier53-check";
import { runTier53FinalTests } from "./tier53-final";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const slash = (p: string) => p.split(path.sep).join("/");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(p) ? [slash(p)] : [];
  });
}
const SCREENS = () => ["app", "components", "lib"].flatMap(sources);

/** The places that keep their own colours: the landing page, the paper invoice, the last-resort error page. */
export const RAW_ALLOWED: string[] = [
  "components/landing/",
  "app/(saas)/page.tsx",
  "components/invoices/invoice-document.tsx",
  "app/global-error.tsx",
];

/** Every match of `re` outside RAW_ALLOWED, as "file:line match". */
function rawUses(re: RegExp): string[] {
  return SCREENS()
    .filter((f) => !RAW_ALLOWED.some((a) => f.startsWith(a)))
    .flatMap((f) => read(f).split("\n").flatMap((l, i) => (l.match(new RegExp(re, "g")) ?? []).map((m) => `${f}:${i + 1} ${m}`)));
}

const PREFIX = "(?:bg|text|border(?:-[trblxyse])?|ring|ring-offset|divide(?:-[xy])?|from|via|to|fill|stroke|shadow|outline|placeholder|decoration|accent|caret)";
const HUES = "amber|yellow|orange|emerald|green|teal|red|rose|blue|sky|cyan|indigo|violet|purple";

const t = (cls: string) => transform(`const a = "${cls}";`).code.slice('const a = "'.length, -2);

/** An oklch() colour as the browser shows it in sRGB, as hex. */
function oklchHex(lightness: number, chroma: number, hue: number): string {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707601701 * s,
  ];
  const gamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  return "#" + linear.map((x) => Math.round(255 * Math.min(1, Math.max(0, gamma(x)))).toString(16).padStart(2, "0")).join("");
}

/** The test's colour fixture: the Tailwind colours that ship, read from the installed package. "amber-400" → hex. */
const PALETTE: Record<string, string> = Object.fromEntries(
  [...readFileSync("node_modules/tailwindcss/theme.css", "utf8").matchAll(/--color-([a-z]+-\d+): oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\);/g)].map(
    (m) => [m[1] ?? "", oklchHex(Number(m[2]) / 100, Number(m[3]), Number(m[4]))],
  ),
);

/** The 500 shade is too pale or deep for small text in one theme or the other: icons, checkboxes and big text only. */
const small500 = (line: string) =>
  new RegExp(`text-ink-(?:${HUES})-500`).test(line) && !/(?<![\w-])(?:size|h|w)-\d|(?<![\w-])fill-|focus:ring-|(?<![\w-])text-(?:lg|[2-9]?xl)\b/.test(line);

const LIGHT_SELECTORS = `html:has([data-theme-user="light"]):not(:has([data-theme-lock])),
html:has([data-theme-site="light"]):not(:has([data-theme-user])):not(:has([data-theme-lock])),
[data-theme-scope="light"] {`;
const SYSTEM_SELECTOR = `@media (prefers-color-scheme: light) {
  html:has([data-theme-user="system"]):not(:has([data-theme-lock])) {`;

export async function runTier53ThemeTests(harness: TestHarness) {
  harness.setSuite("Tier 53", "Light and dark themes");

  // ── Colour names ────────────────────────────────────────────────────────────────────────
  await harness.test("T53-MAP-01: each raw colour becomes the name for what it is for", async () => {
    harness.assertEqual(t("bg-[#09090b] text-[#fafafa] border-zinc-800"), "bg-page text-ink border-line", "Page, text, line");
    harness.assertEqual(t("hover:bg-zinc-800/60 sm:text-zinc-400 placeholder-zinc-400"), "hover:bg-control/60 sm:text-ink-muted placeholder-ink-muted", "Variants and opacity stay");
    harness.assertEqual(t("text-amber-400 hover:text-emerald-300 bg-amber-500/10"), "text-ink-amber-400 hover:text-ink-emerald-300 bg-amber-500/10", "Accent text is named, accent backgrounds are not");
    harness.assertEqual(t("from-[#121215] to-[#18181c] via-black"), "from-panel to-raised via-scrim", "Gradients");
    harness.assertEqual(t("bg-zinc-900 bg-zinc-850 bg-zinc-700 divide-zinc-800 border-t-zinc-600"), "bg-raised bg-hover bg-control-strong divide-line border-t-line-bold", "Surfaces and lines");
    harness.assertEqual(t("[&>svg]:text-zinc-300 data-[state=on]:bg-zinc-800 !text-white"), "[&>svg]:text-ink-mid data-[state=on]:bg-control !text-ink", "Arbitrary variants and !");
    harness.assertEqual(t("text-amber-600 shadow-black/40 bg-white/10"), "text-amber-600 shadow-scrim/40 bg-ink/10", "Dark accent text is left alone");
  });

  await harness.test("T53-MAP-02: the background beside a colour decides what white and black become", async () => {
    harness.assertEqual(t("bg-red-600 text-white hover:bg-red-500"), "bg-red-600 text-on-solid hover:bg-red-500", "White on a solid colour");
    harness.assertEqual(t("text-zinc-300 hover:bg-red-600 hover:text-white"), "text-ink-mid hover:bg-red-600 hover:text-on-solid", "…also on hover");
    harness.assertEqual(t("text-white hover:bg-red-600"), "text-ink hover:bg-red-600", "A hover colour doesn't change the resting text");
    harness.assertEqual(t("bg-gradient-to-r from-emerald-600 to-teal-600 text-white"), "bg-gradient-to-r from-emerald-600 to-teal-600 text-on-solid", "…or a solid gradient");
    harness.assertEqual(t("bg-black/60 text-white"), "bg-scrim/60 text-on-media", "White over a dark veil");
    harness.assertEqual(t("bg-red-500/10 text-white"), "bg-red-500/10 text-ink", "A tint is not solid");
    harness.assertEqual(t("bg-amber-500 text-black"), "bg-amber-500 text-on-accent", "Black on amber");
    harness.assertEqual(t("bg-white text-zinc-900 hover:bg-zinc-100 border-zinc-300"), "bg-paper text-on-paper hover:bg-paper-hover border-line-paper", "White paper stays white");
    harness.assertEqual(t("after:bg-white peer-checked:after:border-white"), "after:bg-paper peer-checked:after:border-paper", "A white knob keeps its white edge");
    const solid = transform('"bg-black text-sm"');
    harness.assertEqual(solid.manual.length, 1, "Solid black is left for a person to decide");
    harness.assertEqual(solid.code, '"bg-black text-sm"', "…and not rewritten");
    harness.assertEqual(transform(transform('"bg-zinc-900 text-white"').code).changes, 0, "Running twice changes nothing");
    const source = "// text-white\nconst a = <p title=\"x\">Don't use text-white {cn(\"text-white\", `p-2 ${b ? \"text-zinc-400\" : \"\"} bg-zinc-800`)}</p>;";
    harness.assertEqual(
      transform(source).code,
      "// text-white\nconst a = <p title=\"x\">Don't use text-white {cn(\"text-ink\", `p-2 ${b ? \"text-ink-muted\" : \"\"} bg-control`)}</p>;",
      "Only strings change: not comments or words on screen",
    );
  });

  await harness.test("T53-GUARD-01: screens name their colours, and every name has a value", async () => {
    harness.assertDeepEqual(
      rawUses(new RegExp(`(?<![\\w-])${PREFIX}-(?:zinc-\\d{2,3}|white|black|\\[#[0-9a-fA-F]{3,8}\\])(?![\\w-])`)),
      [],
      "No raw grey, black, white or hex class",
    );
    harness.assertDeepEqual(rawUses(new RegExp(`(?<![\\w-])text-(?:${HUES})-[1-5]00(?!\\d)`)), [], "No raw accent text");
    const css = read("app/theme.css");
    const NAME = "page|sunken|panel|raised|hover|control(?:-strong)?|dot|line(?:-strong|-bold|-paper)?|ink(?:-soft|-mid|-muted|-faint|-(?:" + HUES + ")-\\d{3})?|on-(?:accent|solid|media|paper)|scrim|paper(?:-hover)?|swatch-offwhite|wall-trim";
    const used = new Set(
      SCREENS().flatMap((f) => [...read(f).matchAll(new RegExp(`(?<![\\w-])${PREFIX}-(${NAME})(?![\\w-])`, "g"))].map((m) => m[1])),
    );
    harness.assert(used.size > 20, `Screens use the names (${used.size} found)`);
    harness.assertDeepEqual([...used].filter((n) => !css.includes(`--color-${n}:`)), [], "Every name used is in app/theme.css");
    harness.assert(read("app/globals.css").includes('@import "./theme.css";'), "globals.css loads the names");
  });

  // ── Light values ────────────────────────────────────────────────────────────────────────
  await harness.test("T53-LIGHT-01: every dark value has a light one, the same for 'Light' and 'Match my device'", async () => {
    const css = read("app/theme.css");
    harness.assert(css.includes(LIGHT_SELECTORS), "Light applies for a person's choice, a studio's website, or a part kept light");
    harness.assert(css.includes(SYSTEM_SELECTOR), "…and follows the device only when the person chose that");
    const v = themeValues(css, PALETTE);
    harness.assert(Object.keys(v.dark).length > 80, `The dark values are read (${Object.keys(v.dark).length})`);
    harness.assertDeepEqual(v.system, v.light, "Both light blocks are identical");
    harness.assertDeepEqual(Object.keys(v.dark).filter((n) => !(n in v.light)), [], "No name is left without a light value");
    harness.assertEqual((css.match(/color-scheme: light;/g) ?? []).length, 2, "Browser-drawn controls follow");
  });

  await harness.test("T53-LIGHT-02: text is readable in both themes", async () => {
    harness.assertEqual(Math.round(contrastRatio("#ffffff", "#000000")), 21, "The measure: black on white is 21");
    harness.assertEqual(contrastRatio("#777777", "#777777"), 1, "…and a colour on itself is 1");
    harness.assertEqual(blend("#000000", "#ffffff", 0.1), "#e6e6e6", "A 10% tint");
    const v = themeValues(read("app/theme.css"), PALETTE);
    for (const [theme, values] of [["dark", v.dark], ["light", v.light]] as const) {
      const poor: string[] = [];
      const value = (name: string) => values[name] ?? ""; // a missing name measures as unreadable
      const check = (ink: string, over: string, background: string) => {
        const ratio = contrastRatio(value(ink), background);
        if (!(ratio >= 4.5)) poor.push(`${ink} on ${over}: ${ratio.toFixed(2)}`);
      };
      for (const ink of ["ink", "ink-soft", "ink-mid", "ink-muted"])
        for (const bg of ["page", "sunken", "panel", "raised", "hover", "control"]) check(ink, bg, value(bg));
      for (const ink of ["ink", "ink-soft"]) check(ink, "control-strong", value("control-strong"));
      for (const hue of HUES.split("|"))
        for (const level of [100, 200, 300, 400])
          for (const bg of ["page", "panel", "raised"]) {
            check(`ink-${hue}-${level}`, bg, value(bg));
            check(`ink-${hue}-${level}`, `${hue} tint on ${bg}`, blend(PALETTE[`${hue}-500`] ?? "", value(bg), 0.1));
          }
      harness.assertDeepEqual(poor, [], `Everything reaches 4.5:1 in ${theme}`);
    }
  });

  await harness.test("T53-LIGHT-03: the 500 accent text is only on icons, checkboxes and big text", async () => {
    harness.assert(small500('<p className="text-xs text-ink-amber-500">'), "The check catches small text");
    harness.assert(!small500('<Heart className="size-4 text-ink-red-500" />'), "…and lets an icon through");
    const offenders = SCREENS()
      .filter((f) => f !== "app/not-found.tsx") // always dark
      .flatMap((f) => read(f).split("\n").flatMap((l, i) => (small500(l) ? [`${f}:${i + 1}`] : [])));
    harness.assertDeepEqual(offenders, [], "No small 500 text");
  });

  await harness.test("T53-LIGHT-04: scrollbars follow the theme", async () => {
    harness.assert(read("app/globals.css").includes("scrollbar-color: var(--line-strong) transparent;"), "Scrollbar colour is a name");
  });

  // ── Which theme each page gets ──────────────────────────────────────────────────────────
  await runTier53PageTests(harness);
  await runTier53SwitchTests(harness);
  await runTier53SiteTests(harness);
  await runTier53BrandTests(harness);
  await runTier53KeepTests(harness);
  await runTier53CheckTests(harness, PALETTE);
  await runTier53FinalTests(harness, PALETTE);
}
