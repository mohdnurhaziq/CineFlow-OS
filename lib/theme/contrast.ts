/** Colour sums for the themes: WCAG contrast, tints, and the values app/theme.css gives each name. */

function channels(color: string): [number, number, number] {
  const hex = color.replace("#", "");
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

const toHex = (rgb: number[]) => "#" + rgb.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");

function luminance(color: string): number {
  const linear = (x: number) => {
    const c = x / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = channels(color);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG contrast between two hex colours: 1 (the same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [one, two] = [luminance(a), luminance(b)];
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

/** `color` laid over `over` at the given opacity, as a tint like bg-amber-500/10 shows. */
export function blend(color: string, over: string, alpha: number): string {
  const under = channels(over);
  const top = channels(color);
  return toHex(([0, 1, 2] as const).map((i) => top[i] * alpha + under[i] * (1 - alpha)));
}

/** The `--name: value;` lines of the first rule whose selector ends with `selector`. */
function declarations(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return {};
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
}

/**
 * The colour of every name in each theme, as hex: dark, light, and light by way of "Match my
 * device". `palette` gives the hex of Tailwind's own colours ("amber-400").
 */
export function themeValues(css: string, palette: Record<string, string>) {
  const text = css.replace(/\r\n/g, "\n");
  const resolve = (set: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(set).map(([name, value]) => {
        const tailwind = /^var\(--color-([a-z]+-\d+)\)$/.exec(value);
        return [name, palette[tailwind?.[1] ?? ""] ?? value];
      }),
    );
  const media = text.indexOf("@media (prefers-color-scheme: light)");
  return {
    dark: resolve(declarations(text, ':root,\n[data-theme-scope="dark"]')),
    light: resolve(declarations(text, '[data-theme-scope="light"]')),
    system: resolve(media < 0 ? {} : declarations(text.slice(media), "html:has([data-theme-user=\"system\"]):not(:has([data-theme-lock]))")),
  };
}
