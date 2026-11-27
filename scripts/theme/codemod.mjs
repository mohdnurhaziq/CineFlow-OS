// Moves raw colour classes to the names in app/theme.css, inside quoted strings and template
// literals only. See docs/superpowers/plans/2026-11-27-light-and-dark.md, "Colour names".
//   node scripts/theme/codemod.mjs app components lib           report only
//   node scripts/theme/codemod.mjs --write app components lib   rewrite
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

/** Places that keep their own colours (the same list as the guard in tests/e2e/tier53-theme.test.ts). */
const SKIP = ["components/landing/", "app/(saas)/page.tsx", "components/invoices/invoice-document.tsx", "app/global-error.tsx"];

const ACCENTS = ["amber", "yellow", "orange", "emerald", "green", "teal", "red", "rose", "blue", "sky", "cyan", "indigo", "violet", "purple"];

const HEX = Object.fromEntries(
  Object.entries({
    page: ["09090b", "0b0b0e", "0a0a0d", "070709", "0c0c0f"],
    sunken: ["0d0d10", "0e0e11", "0f0f12", "111115"],
    panel: ["121215", "141417", "141418", "151518", "15151a", "16161b", "16161c"],
    raised: ["18181b", "18181c"],
    ink: ["fafafa"],
    "swatch-offwhite": ["f6f4eb"], // a physical mat colour
    "wall-trim": ["e8e6df"], // the room scene's skirting
  }).flatMap(([name, list]) => list.map((hex) => [hex, name])),
);

const SURFACE = { 950: "page", 900: "raised", 850: "hover", 800: "control", 750: "control-strong", 700: "control-strong", 500: "dot" };
const TEXT = { 50: "ink", 100: "ink", 200: "ink-soft", 300: "ink-mid", 400: "ink-muted", 600: "ink-faint", 900: "on-paper" };
const LINE = {
  200: "line-paper", 300: "line-paper", 400: "line-bold", 500: "line-bold", 600: "line-bold",
  700: "line-strong", 750: "line-strong", 800: "line", 850: "line", 900: "line",
};

const SURFACE_UTILS = new Set(["bg", "from", "via", "to", "fill"]);
const TEXT_UTILS = new Set(["text", "placeholder"]);
const isLineUtil = (u) => /^(border(-[trblxyse])?|ring|ring-offset|divide(-[xy])?|outline|decoration|stroke)$/.test(u);

const UTILITY = /^(bg|text|border(?:-[trblxyse])?|ring-offset|ring|divide(?:-[xy])?|from|via|to|fill|stroke|shadow|outline|placeholder|decoration|accent|caret)-(.+)$/;

/** "hover:bg-zinc-800/60" → variants "hover:", utility "bg", value "zinc-800", opacity "/60". */
function parse(token) {
  let depth = 0;
  let cut = 0;
  for (let i = 0; i < token.length; i++) {
    if (token[i] === "[") depth++;
    else if (token[i] === "]") depth--;
    else if (token[i] === ":" && depth === 0) cut = i + 1;
  }
  const variants = token.slice(0, cut);
  let rest = token.slice(cut);
  const bang = rest.startsWith("!") ? "!" : "";
  rest = rest.slice(bang.length);
  const match = UTILITY.exec(rest);
  if (!match) return null;
  const [, utility, tail] = match;
  const split = /^(.*?)(\/(?:\d+|\[[^\]]*\]))?(!?)$/.exec(tail);
  return { variants, bang, utility, value: split[1], opacity: split[2] ?? "", after: split[3] };
}

/** What the other classes in the same string say about the background behind a text colour. */
function context(tokens) {
  const found = { solid: [], scrim: [], paper: [] };
  for (const p of tokens) {
    if (!p) continue;
    const { utility, value, opacity, variants } = p;
    const accent = /^([a-z]+)-(500|600|700)$/.exec(value);
    const solidHue = accent && ACCENTS.includes(accent[1]) && accent[1] !== "amber" && accent[1] !== "yellow";
    if ((utility === "bg" || utility === "from") && !opacity && (solidHue || value === "destructive")) found.solid.push(variants);
    if (utility === "bg" && (value === "black" || value === "scrim")) found.scrim.push(variants);
    if (utility === "bg" && !opacity && (value === "white" || value === "paper" || value === "zinc-50" || value === "zinc-100")) found.paper.push(variants);
  }
  return found;
}

/** A background applies to a text colour when it is always there, or there in the same state. */
const applies = (list, variants) => list.some((v) => v === "" || v === variants);

function rename(p, around) {
  const { utility, value, opacity, variants } = p;

  const accent = /^([a-z]+)-([1-5]00)$/.exec(value);
  if (utility === "text" && accent && ACCENTS.includes(accent[1])) return `ink-${value}`;

  const hex = /^\[#([0-9a-fA-F]{3,8})\]$/.exec(value);
  if (hex) return HEX[hex[1].toLowerCase()] ?? null;

  if (value === "white") {
    if (utility === "bg") return opacity ? (applies(around.scrim, variants) ? "on-media" : "ink") : "paper";
    if (utility === "text") {
      if (applies(around.solid, variants)) return "on-solid";
      if (applies(around.scrim, variants)) return "on-media";
      return "ink";
    }
    // a white edge round a white knob stays white
    if (isLineUtil(utility)) return around.paper.length ? "paper" : "ink";
    return "ink";
  }

  if (value === "black") {
    if (utility === "text") return "on-accent";
    return "scrim";
  }

  const zinc = /^zinc-(\d{2,3})$/.exec(value);
  if (!zinc) return null;
  const level = Number(zinc[1]);
  if (TEXT_UTILS.has(utility)) return TEXT[level] ?? null;
  if (SURFACE_UTILS.has(utility)) {
    if (level === 50) return "paper";
    if (level === 100) return variants.includes("hover:") ? "paper-hover" : "paper";
    return SURFACE[level] ?? null;
  }
  if (isLineUtil(utility)) return LINE[level] ?? null;
  return null;
}

/** One string's text (a template literal's fixed parts are one string). */
function rewriteChunks(chunks, manual) {
  const words = chunks.flatMap((c) => c.split(/\s+/)).filter(Boolean);
  const around = context(words.map(parse));
  let changes = 0;
  const out = chunks.map((chunk) =>
    chunk.replace(/[^\s]+/g, (word) => {
      const p = parse(word);
      if (!p) return word;
      // Solid black is a person's call: a picture's surround (scrim) or a field or card (page).
      if (p.utility === "bg" && p.value === "black" && !p.opacity) {
        manual.push(chunks.join("…").trim());
        return word;
      }
      const name = rename(p, around);
      if (!name) {
        if (/^(zinc-\d+|\[#[0-9a-fA-F]{3,8}\])$/.test(p.value)) manual.push(`${word}  in  ${chunks.join("…").trim()}`);
        return word;
      }
      changes++;
      return `${p.variants}${p.bang}${p.utility}-${name}${p.opacity}${p.after}`;
    }),
  );
  return { out, changes };
}

export function transform(source, fileName = "file.tsx") {
  const kind = fileName.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX;
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const manual = [];
  const edits = [];
  let changes = 0;

  /** The text between a literal's delimiters, as written. */
  const inner = (node) => {
    const start = node.getStart(file) + 1;
    const tail = node.kind === ts.SyntaxKind.TemplateHead || node.kind === ts.SyntaxKind.TemplateMiddle ? 2 : 1;
    return { start, end: node.end - tail };
  };

  const rewrite = (nodes) => {
    const spans = nodes.map(inner);
    const result = rewriteChunks(spans.map((s) => source.slice(s.start, s.end)), manual);
    changes += result.changes;
    spans.forEach((s, i) => edits.push({ ...s, text: result.out[i] }));
  };

  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) rewrite([node]);
    else if (ts.isTemplateExpression(node)) rewrite([node.head, ...node.templateSpans.map((s) => s.literal)]);
    ts.forEachChild(node, visit);
  };
  visit(file);

  let code = source;
  for (const e of edits.sort((a, b) => b.start - a.start)) code = code.slice(0, e.start) + e.text + code.slice(e.end);
  return { code, changes, manual };
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p.split(path.sep).join("/")] : [];
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const write = process.argv.includes("--write");
  const dirs = process.argv.slice(2).filter((a) => a !== "--write");
  let total = 0;
  let files = 0;
  const decide = [];
  for (const file of dirs.flatMap(walk)) {
    if (SKIP.some((s) => file.startsWith(s))) continue;
    const source = fs.readFileSync(file, "utf8");
    const { code, changes, manual } = transform(source, file);
    for (const m of manual) decide.push(`${file}: ${m}`);
    if (!changes) continue;
    total += changes;
    files++;
    if (write) fs.writeFileSync(file, code);
  }
  console.log(`${write ? "Rewrote" : "Would rewrite"} ${total} classes in ${files} files.`);
  console.log(`To decide (${decide.length}):`);
  for (const d of decide) console.log("  " + d);
}
