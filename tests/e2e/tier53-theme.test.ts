/**
 * Tier 53: light and dark themes
 * - Screens name colours by what they are for; app/theme.css gives each name its value
 * - The codemod that moved the raw classes over, and the guard that keeps them out
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { TestHarness } from "./test-harness";
import { transform } from "../../scripts/theme/codemod.mjs";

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
}
