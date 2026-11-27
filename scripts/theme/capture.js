// Screenshots of the pages in pages.json at phone and desktop width, in one theme, with a
// readability check of every page. Run it with the browser tool's "run code from file"; it needs
// the dev copy with demo data at BASE. Pictures go to .playwright-mcp/theme/<OUT>/<name>-<width>.png;
// compare two folders with: node scripts/theme/compare.mjs <beforeDir> <afterDir>
// THEME sets the visitor's own choice (cookie) and the demo studio's website theme (through its
// settings page, then back to Dark at the end).
async (page) => {
  const THEME = "dark"; // "dark" | "light"
  const OUT = "check-dark";
  const ONLY = []; // page names to capture; empty means all
  const BASE = "http://localhost:3000";
  const ROOT = "C:/Dev-System/CineFlow-OS"; // the browser tool has no filesystem module
  const WIDTHS = [390, 1280];
  const PASSWORD = "password123"; // demo data only (prisma/seed.ts)
  const SIGN_IN = {
    owner: { path: "/lumina-cine/login", email: "alex@luminacine.com" },
    client: { path: "/lumina-cine/login", email: "elena@luxurybrand.com" },
    super: { path: "/super-admin/login", email: "superadmin@cineflow.app" },
  };
  const STILL =
    "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}";

  await page.goto(`file:///${ROOT}/scripts/theme/pages.json`);
  let pages = JSON.parse(await page.locator("body").innerText());
  if (ONLY.length) pages = pages.filter((p) => ONLY.includes(p.name));

  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });

  const settle = async () => {
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.addStyleTag({ content: STILL });
    // Load lazy pictures, then hold videos on their first frame.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
      document.querySelectorAll("video").forEach((v) => {
        v.pause();
        v.currentTime = 0;
      });
      await document.fonts.ready;
      await Promise.race([
        Promise.all([...document.images].map((i) => i.decode().catch(() => {}))),
        new Promise((r) => setTimeout(r, 5000)),
      ]);
    });
    await page.waitForTimeout(700);
  };

  /** Text that doesn't reach 4.5:1 (3:1 from 18px), measured against what is painted behind it. */
  const audit = () =>
    page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const pen = canvas.getContext("2d", { willReadFrequently: true });
      const cache = new Map();
      // Any CSS colour (oklch, color-mix…) as [r, g, b, alpha 0..1].
      const rgba = (css) => {
        if (!cache.has(css)) {
          pen.clearRect(0, 0, 1, 1);
          pen.fillStyle = "rgba(0,0,0,0)";
          pen.fillStyle = css;
          pen.fillRect(0, 0, 1, 1);
          const d = pen.getImageData(0, 0, 1, 1).data;
          cache.set(css, [d[0], d[1], d[2], d[3] / 255]);
        }
        return cache.get(css);
      };
      const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
      const lum = (c) => {
        const l = [0, 1, 2].map((i) => {
          const v = c[i] / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
      };
      const ratio = (a, b) => {
        const [x, y] = [lum(a), lum(b)];
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const base = rgba(getComputedStyle(document.body).backgroundColor);
      /** The possible colours behind an element: more than one when a gradient is on the way. */
      const behind = (el) => {
        const layers = [];
        for (let e = el; e; e = e.parentElement) {
          const s = getComputedStyle(e);
          const stops = s.backgroundImage.includes("gradient")
            ? (s.backgroundImage.match(/(?:rgba?|oklab|oklch|color|hsla?)\((?:[^()]|\([^()]*\))*\)|#[0-9a-f]{3,8}/gi) || []).map(rgba).filter((c) => c[3] > 0.5)
            : [];
          const fill = rgba(s.backgroundColor);
          if (stops.length) layers.push(stops);
          if (fill[3] > 0) layers.push([fill]);
          if (fill[3] >= 0.99 || stops.some((c) => c[3] >= 0.99)) break;
        }
        let colours = [base];
        for (const layer of layers.reverse()) colours = layer.flatMap((top) => colours.map((under) => over(top, under))).slice(0, 12);
        return colours;
      };
      const found = [];
      for (const el of document.querySelectorAll("body *")) {
        const field = el.matches("input[placeholder], textarea[placeholder]") && !el.value;
        const words = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
        if (!field && !words) continue;
        if (!field && !/[\p{L}\p{N}]/u.test(words)) continue;
        if (el.closest("[disabled], [aria-disabled='true'], .cursor-not-allowed, nextjs-portal, option, svg, .sr-only")) continue;
        // Parts kept dark over a photo or video are judged by eye: the picture is what's behind them.
        const scope = el.closest("[data-theme-scope]");
        if (scope && scope.querySelector("img, video, [style*='background-image']")) continue;
        const box = el.getBoundingClientRect();
        if (box.width < 3 || box.height < 3) continue;
        let opacity = 1;
        let hidden = false;
        for (let e = el; e; e = e.parentElement) {
          const s = getComputedStyle(e);
          opacity *= Number(s.opacity);
          if (s.visibility === "hidden" || s.display === "none") hidden = true;
        }
        if (hidden || opacity < 0.05) continue;
        const style = getComputedStyle(el);
        if (style.webkitTextFillColor === "rgba(0, 0, 0, 0)" || style.backgroundClip === "text") continue;
        const ink = rgba(field ? getComputedStyle(el, "::placeholder").color : style.color);
        const need = parseFloat(style.fontSize) >= 18 ? 3 : 4.5;
        const worst = Math.min(...behind(el).map((bg) => ratio(over([ink[0], ink[1], ink[2], ink[3] * opacity], bg), bg)));
        if (worst < need - 0.05)
          found.push({
            text: (field ? "placeholder: " + el.getAttribute("placeholder") : words).slice(0, 50),
            ratio: Math.round(worst * 100) / 100,
            cls: String(el.getAttribute("class") || el.parentElement?.getAttribute("class") || "").slice(0, 140),
            faded: opacity < 0.99,
          });
      }
      return { found, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });

  const dress = () => page.context().addCookies([{ name: "cineflow_theme", value: THEME, url: BASE }]);
  const signIn = async (who) => {
    await page.context().clearCookies();
    await dress();
    if (who === "visitor") return;
    const { path, email } = SIGN_IN[who];
    // Text typed before the page is ready is cleared when it becomes ready: check it stayed, and try again.
    for (let attempt = 1; ; attempt++) {
      await page.goto(BASE + path);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(500 * attempt);
      const mail = page.locator("input[type=email]").first();
      await mail.fill(email);
      await page.locator("input[type=password]").first().fill(PASSWORD);
      await page.waitForTimeout(300);
      if ((await mail.inputValue()) === email) {
        await page.locator("form button[type=submit]").first().click();
        const left = await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 20000 }).then(() => true, () => false);
        if (left) return;
      }
      if (attempt === 3) throw new Error(`Could not sign in as ${who}`);
    }
  };
  const setStudioTheme = async (value) => {
    await signIn("owner");
    await page.goto(BASE + "/lumina-cine/admin/settings");
    await page.waitForLoadState("networkidle").catch(() => {});
    const field = page.locator("#studio-site-theme");
    if ((await field.inputValue()) === value) return;
    await field.selectOption(value);
    await page.getByRole("button", { name: "Save changes" }).first().click();
    await page.getByText("All changes saved").waitFor({ timeout: 30000 }); // a save can take several seconds
    await page.reload();
    if ((await field.inputValue()) !== value) throw new Error("The website theme was not saved");
  };

  const problems = [];
  const issues = {};
  let saved = 0;
  await setStudioTheme(THEME === "light" ? "LIGHT" : "DARK");
  try {
    let who = null;
    for (const entry of pages) {
      if (entry.as !== who) {
        who = entry.as;
        await signIn(who);
      }
      for (const width of WIDTHS) {
        try {
          await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
          const response = await page.goto(BASE + entry.path);
          await settle();
          const status = response ? response.status() : 0;
          const landed = new URL(page.url()).pathname;
          const wanted = entry.path.split("?")[0];
          if (status !== (entry.status || 200)) problems.push(`${entry.name}-${width}: HTTP ${status}`);
          if (landed !== wanted) problems.push(`${entry.name}-${width}: ended on ${landed}`);
          await page.screenshot({ path: `.playwright-mcp/theme/${OUT}/${entry.name}-${width}.png`, fullPage: true, animations: "disabled" });
          saved++;
          const result = await audit();
          if (result.sideways > 1) problems.push(`${entry.name}-${width}: scrolls sideways by ${result.sideways}px`);
          // One line per distinct fault, with the pages that show it.
          for (const f of result.found) {
            const key = `${f.ratio} | ${f.cls}${f.faded ? " | faded" : ""}`;
            issues[key] ||= { text: f.text, pages: [] };
            const where = `${entry.name}-${width}`;
            if (issues[key].pages.length < 3 && !issues[key].pages.includes(where)) issues[key].pages.push(where);
          }
        } catch (error) {
          problems.push(`${entry.name}-${width}: ${String(error.message).split("\n")[0]}`);
        }
      }
    }
  } finally {
    if (THEME === "light") {
      // A failed restore is reported, and must not throw away the results.
      await setStudioTheme("DARK").catch((error) => problems.push(`THE DEMO STUDIO'S WEBSITE IS STILL LIGHT: ${String(error.message).split("\n")[0]}`));
    }
  }
  const list = Object.entries(issues).map(([key, v]) => `${key} | "${v.text}" | ${v.pages.join(", ")}`).sort();
  return { theme: THEME, out: OUT, saved, expected: pages.length * WIDTHS.length, problems, issueCount: list.length, issues: list };
}
