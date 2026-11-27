/**
 * Tier 53, sixth part: what stays dark in both themes. Called by tier53-theme.test.ts.
 */
import { readFileSync } from "node:fs";
import { TestHarness } from "./test-harness";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

/**
 * Each element kept dark: its file, and how its class list begins. The attribute is written just
 * before className, so this finds the very element.
 */
const DARK_SCOPES: [file: string, what: string, classStart: string][] = [
  // Photo and video viewers, and the wall-art room scenes
  ["components/showcase/media-lightbox-modal.tsx", "portfolio photo viewer", "fixed inset-0 z-50"],
  ["components/showcase/video-reel-modal.tsx", "video reel viewer", "fixed inset-0 z-50"],
  ["components/vault/photo-grid.tsx", "gallery photo viewer", "fixed inset-0 z-50"],
  ["components/vault/video-player-card.tsx", "gallery video player", "rounded-2xl border border-line bg-panel overflow-hidden"],
  ["components/visualizer/room-scene.tsx", "wall-art room", "relative rounded-3xl"],
  ["components/visualizer/sofa-mockup.tsx", "the room's sofa", "relative flex flex-col items-center"],
  // Signature boxes, and saved signatures: amber ink on nothing is faint on white
  ["components/proposals/signature-pad.tsx", "proposal signature box", "relative rounded-2xl border-2 border-dashed"],
  ["components/logistics/release-signature-pad.tsx", "release signature box", "relative rounded-2xl border-2 border-dashed"],
  ["components/logistics/release-form-shell.tsx", "saved release signature", "rounded-lg border border-line bg-page p-2"],
  ["components/proposals/signed-acceptance-view.tsx", "saved proposal signature", "p-4 rounded-xl border border-line bg-page"],
  // Text and buttons drawn on photos or video
  ["components/showcase/showcase-big-slider.tsx", "website's big slider", "group relative w-full"],
  ["components/showcase/portfolio-grid.tsx", "portfolio card picture", "relative aspect-[4/3] bg-raised overflow-hidden"],
  ["components/vault/photo-grid.tsx", "gallery photo tile", "relative aspect-[3/2] overflow-hidden"],
  ["components/visualizer/frame-canvas.tsx", "frame size label", "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-scrim/85"],
  ["components/admin/cms/cms-manager.tsx", "showcase card picture", "relative aspect-video bg-raised overflow-hidden"],
  ["components/admin/cms/showcase-item-dialog.tsx", "photo actions in the showcase editor", "absolute inset-0 bg-scrim/60 opacity-0"],
  ["components/admin/projects/project-workspace.tsx", "delivered file tile", "relative rounded-lg border border-line overflow-hidden bg-scrim"],
  ["components/checkout/verification-queue.tsx", "'Zoom receipt' label", "absolute inset-x-0 bottom-0"],
  ["components/account/client-booking-detail-view.tsx", "photo title on hover", "absolute inset-0 bg-scrim/40"],
];

export async function runTier53KeepTests(harness: TestHarness) {
  await harness.test("T53-KEEP-01: viewers, signatures and text on pictures stay dark", async () => {
    for (const [file, what, classStart] of DARK_SCOPES) {
      const found = new RegExp(`data-theme-scope="dark"\\s+className=(?:"|\\{\`)${classStart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(read(file));
      harness.assert(found, `The ${what} is kept dark`, file);
    }
    const css = read("app/theme.css");
    harness.assert(
      css.includes("@layer base {\n  [data-theme-scope] {\n    color: var(--ink);"),
      "A kept part's own text colour classes still win over the part's default",
    );
  });

  await harness.test("T53-KEEP-02: QR codes sit on white, and the invoice stays white paper", async () => {
    for (const [file, alt] of [["components/admin/settings/payments-tab.tsx", "settings"], ["components/checkout/qr-payment-form.tsx", "checkout"]] as const)
      harness.assert(/(?<![\w-])bg-paper(?![\w-])/.test(read(file)), `The QR code in ${alt} sits on white`);
    const invoice = read("components/invoices/invoice-document.tsx");
    harness.assert(!/(?<![\w-])(?:bg|text|border|divide)-(?:page|sunken|panel|raised|control|line|ink)(?![a-z])/.test(invoice), "The invoice takes no theme colour");
    harness.assert(!invoice.includes("data-theme"), "…and needs no theme marker");
  });
}
