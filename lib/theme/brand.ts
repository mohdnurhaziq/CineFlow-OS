/**
 * A studio's accent colour, made readable. The colour the studio saved is never changed: fills use
 * it as it is, text on it is black or white, and where it is used as text each theme gets a shade
 * of it that reads there (app/theme.css picks: text-brand-ink, bg-brand, text-brand-on).
 */
import type { CSSProperties } from "react";
import { blend, contrastRatio } from "./contrast";

const AMBER = "#f59e0b";
const DARK_CARD = "#121215";
// The least forgiving backgrounds the colour is used as text on: its own tint, over a dark card or
// the light page.
const darkSurface = (brand: string) => blend(brand, DARK_CARD, 0.15);
const lightSurface = (brand: string) => blend(brand, "#f4f4f5", 0.15);

/** "#F59E0B" or "#fff" as six lowercase digits; anything else is CineFlow's amber. */
function hexOr(color: string | null | undefined): string {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((color ?? "").trim());
  if (!match) return AMBER;
  const digits = match[1]!.toLowerCase();
  return `#${digits.length === 3 ? [...digits].map((c) => c + c).join("") : digits}`;
}

/** The colour itself if it reads on `surface`; otherwise mixed toward black or white, only as far as needed. */
export function readableInk(color: string, surface: string, min = 4.5): string {
  if (contrastRatio(color, surface) >= min) return color;
  const toward = contrastRatio("#ffffff", surface) > contrastRatio("#000000", surface) ? "#ffffff" : "#000000";
  for (let step = 1; step < 50; step++) {
    const shade = blend(toward, color, step / 50);
    if (contrastRatio(shade, surface) >= min) return shade;
  }
  return toward;
}

/** Black or white, whichever reads better on `color`. */
export function textOn(color: string): "#000000" | "#ffffff" {
  return contrastRatio("#000000", color) >= contrastRatio("#ffffff", color) ? "#000000" : "#ffffff";
}

export type BrandVars = Record<"--brand" | "--brand-ink-dark" | "--brand-ink-light" | "--brand-on", string>;

/** The style for an element that shows a studio's colour, with the classes above. */
export function brandVars(color: string | null | undefined): BrandVars & CSSProperties {
  const brand = hexOr(color);
  return {
    "--brand": brand,
    "--brand-ink-dark": readableInk(brand, darkSurface(brand)),
    "--brand-ink-light": readableInk(brand, lightSurface(brand)),
    "--brand-on": textOn(brand),
  };
}
