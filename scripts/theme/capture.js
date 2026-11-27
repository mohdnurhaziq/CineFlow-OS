// Screenshots of the pages in pages.json at phone and desktop width, for comparing before and
// after a colour change. Run it with the browser tool's "run code from file"; it needs the dev
// copy with demo data at BASE. Pictures go to .playwright-mcp/theme/<OUT>/<name>-<width>.png,
// then: node scripts/theme/compare.mjs <beforeDir> <afterDir>
async (page) => {
  const OUT = "before";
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

  const signIn = async (who) => {
    await page.context().clearCookies();
    if (who === "visitor") return;
    const { path, email } = SIGN_IN[who];
    await page.goto(BASE + path);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.locator("input[type=email]").first().fill(email);
    await page.locator("input[type=password]").first().fill(PASSWORD);
    await Promise.all([
      page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 30000 }),
      page.locator("form button[type=submit]").first().click(),
    ]);
  };

  const saved = [];
  const problems = [];
  let who = null;
  for (const entry of pages) {
    if (entry.as !== who) {
      who = entry.as;
      await signIn(who);
    }
    for (const width of WIDTHS) {
      try {
        await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
        let response = await page.goto(BASE + entry.path);
        await settle();
        if (entry.follow) {
          const href = await page.locator(entry.follow).first().getAttribute("href", { timeout: 5000 });
          response = await page.goto(BASE + href);
          await settle();
        }
        const status = response ? response.status() : 0;
        const landed = new URL(page.url()).pathname;
        if (status >= 400) problems.push(`${entry.name}-${width}: HTTP ${status}`);
        if (!entry.follow && landed !== entry.path) problems.push(`${entry.name}-${width}: ended on ${landed}`);
        await page.screenshot({ path: `.playwright-mcp/theme/${OUT}/${entry.name}-${width}.png`, fullPage: true, animations: "disabled" });
        saved.push(`${entry.name}-${width}`);
      } catch (error) {
        problems.push(`${entry.name}-${width}: ${String(error.message).split("\n")[0]}`);
      }
    }
  }
  return { out: OUT, saved: saved.length, expected: pages.length * WIDTHS.length, problems };
}
