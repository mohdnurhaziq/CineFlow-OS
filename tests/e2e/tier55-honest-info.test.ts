/**
 * Tier 55: what clients are told about money is true. A proposal's deposit is the share the studio
 * chose (10 to 100%), not always half; and a booking with no price says so instead of showing 0.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TestHarness } from "./test-harness";
import { asPage, provideReactGlobal } from "./react-tree";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
/** The words a page shows, without its markup. */
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

export async function runTier55HonestInfoTests(harness: TestHarness) {
  harness.setSuite("Tier 55", "Honest information");
  await provideReactGlobal();
  const { paymentSplitLabel } = await import("@/lib/proposals/payment-split");
  const { bookingPriceSummary } = await import("@/lib/bookings/price-summary");
  const { MILESTONE_TITLES, milestoneLabel } = await import("@/lib/labels");
  const { ProposalViewer } = await import("@/components/proposals/proposal-viewer");
  const { sendNotification } = await import("@/lib/notifications");

  await harness.test("T55-SPLIT-01: a proposal's payment plan is the share the studio chose", async () => {
    harness.assertEqual(paymentSplitLabel(50), "50% deposit · 50% before final files", "Half");
    harness.assertEqual(paymentSplitLabel(30), "30% deposit · 70% before final files", "A smaller deposit");
    harness.assertEqual(paymentSplitLabel(33.3), "33.3% deposit · 66.7% before final files", "Decimals, without rounding noise");
    harness.assertEqual(paymentSplitLabel(100), "Paid in full when you sign", "All of it up front");

    const proposal = {
      id: "p", proposalNumber: "PR-T55", title: "T55 Campaign", category: "COMMERCIAL", discipline: "PHOTOGRAPHY",
      basePrice: 1000, totalPrice: 1000, depositPercentage: 30, depositAmount: 300, finalBalanceAmount: 700,
      status: "SENT", contractTerms: "1. The studio's own terms, written for this client.",
      client: { name: "Client", email: "c@example.com" }, studio: { name: "Owner", email: "o@example.com" },
      addOns: [{ id: "a", name: "Drone 4K Aerial Coverage", description: "Aerial shots", price: 200, unit: "FLAT", isSelected: true }],
      invoices: [], project: null,
    };
    const tenant = { id: "t", name: "Studio", slug: "lumina-cine", currency: "MYR" };
    const shown = words(renderToStaticMarkup(await asPage(createElement(ProposalViewer, { tenant, proposal }), "/lumina-cine/proposals/p")));
    harness.assert(shown.includes("30% deposit · 70% before final files"), "The summary shows 30%", shown.slice(0, 400));
    harness.assert(!/50 ?%/.test(shown), "Nothing on the page says 50%", shown.match(/.{60}50 ?%.{40}/)?.[0]);
  });

  await harness.test("T55-SPLIT-02: invoice names and emails don't claim a share", async () => {
    for (const [type, title] of Object.entries(MILESTONE_TITLES)) harness.assert(!title.includes("%"), `${type}: "${title}" names no share`);
    harness.assertEqual(milestoneLabel("RETAINER_50"), "Project retainer", "The deposit invoice");
    harness.assertEqual(milestoneLabel("FINAL_BALANCE_50"), "Project final balance", "The balance invoice");
    const manual = read("app/[tenantSlug]/admin/manual/payments/page.tsx");
    harness.assert(!manual.includes("(50%)"), "The manual uses the same names");

    const signed = await sendNotification({
      event: "PROPOSAL_SIGNED", studioName: "Studio", studioSlug: "lumina-cine", clientName: "Client", clientEmail: "c@example.com",
      proposalNumber: "PR-T55", projectTitle: "T55 Campaign", totalPrice: 1000, depositRequired: 300, currency: "MYR",
    });
    harness.assert(words(signed.emailHtml).includes("Deposit due:") && !signed.emailHtml.includes("50%"), "The signed email says 'Deposit due', with no share");
    const unlocked = await sendNotification({
      event: "VAULT_UNLOCKED", studioName: "Studio", studioSlug: "lumina-cine", clientName: "Client", clientEmail: "c@example.com",
      projectTitle: "T55 Campaign", vaultUrl: "/lumina-cine/vault/x",
    });
    harness.assert(!unlocked.emailHtml.includes("50%"), "The files-unlocked email names no share");
    harness.assert(!read("lib/actions/onboarding.ts").includes("50% milestone"), "A new studio's sample package makes no 50% claim");
  });

  await harness.test("T55-PRICE-01: a booking with no price says so, and never looks settled", async () => {
    harness.assertDeepEqual(
      bookingPriceSummary({ sessionPrice: null, packagePrice: null, depositAmount: 3250, finalBalancePaid: false }),
      { total: null, remaining: null, state: "unknown" },
      "No price: unknown, not 0 and not settled",
    );
    harness.assertDeepEqual(
      bookingPriceSummary({ sessionPrice: null, packagePrice: 6500, depositAmount: 3250, finalBalancePaid: false }),
      { total: 6500, remaining: 3250, state: "pending" },
      "The package's price when the booking has none",
    );
    harness.assertDeepEqual(
      bookingPriceSummary({ sessionPrice: 800, packagePrice: 6500, depositAmount: 800, finalBalancePaid: false }),
      { total: 800, remaining: 0, state: "settled" },
      "The booking's own price wins; all paid",
    );
    harness.assertDeepEqual(
      bookingPriceSummary({ sessionPrice: null, packagePrice: null, depositAmount: 300, finalBalancePaid: true }),
      { total: null, remaining: 0, state: "settled" },
      "The balance confirmed paid: settled, even with no price",
    );
    harness.assertEqual(bookingPriceSummary({ sessionPrice: 0, packagePrice: null, depositAmount: 0, finalBalancePaid: false }).state, "settled", "A free session is a price of 0");

    const view = read("components/account/client-booking-detail-view.tsx");
    harness.assert(view.includes("bookingPriceSummary(") && !/sessionPrice \?\? booking\.package\?\.price \?\? 0/.test(view), "The client's booking page uses it");
    harness.assert(view.includes("Price not set"), "…and says 'Price not set'");
  });
  await harness.test("T55-TERMS-01: the client reads and signs the studio's own terms, nothing added", async () => {
    const proposal = {
      id: "p", proposalNumber: "PR-T55", title: "T55 Campaign", category: "COMMERCIAL", discipline: "PHOTOGRAPHY",
      basePrice: 1000, totalPrice: 1000, depositPercentage: 30, depositAmount: 300, finalBalanceAmount: 700,
      status: "SENT", contractTerms: "1. Booking: confirmed once signed.\n2. Cancellation: our own wording.",
      client: { name: "Client", email: "c@example.com" }, studio: { name: "Owner", email: "o@example.com" },
      addOns: ["Drone 4K Aerial Coverage", "RAW Footage SSD Master Drive", "Second Camera Operator", "48-Hour Rush Delivery"].map((name, i) => ({ id: "a" + i, name, description: "", price: 100, unit: "FLAT", isSelected: true })),
      invoices: [], project: null,
    };
    const tenant = { id: "t", name: "Studio", slug: "lumina-cine", currency: "MYR" };
    const html = renderToStaticMarkup(await asPage(createElement(ProposalViewer, { tenant, proposal }), "/lumina-cine/proposals/p"));
    const shown = words(html);
    const terms = shown.slice(shown.indexOf("Terms"));
    harness.assert(terms.includes("1. Booking: confirmed once signed.") && terms.includes("2. Cancellation: our own wording."), "The Terms box holds the studio's terms", terms.slice(0, 300));
    harness.assert(/whitespace-pre-line[^>]*>1\. Booking/.test(html), "…on their own lines, as written");
    harness.assertEqual(shown.split("1. Booking: confirmed once signed.").length - 1, 1, "…once, not also as a 'scope'");
    for (const added of ["CORE PRODUCTION SCOPE", "Addendum", "FAA", "non-refundable", "Second Unit", "NVMe"])
      harness.assert(!shown.includes(added), `Nothing the studio didn't write: "${added}"`);
    harness.assert(!/selectedAddonNames|hasDrone/.test(read("components/proposals/proposal-viewer.tsx")), "No clauses chosen by an extra's name");
  });

  await harness.test("T55-SHEET-01: a call sheet's hospital is the one the studio entered, or says none was", async () => {
    const { CallSheetShell } = await import("@/components/logistics/call-sheet-shell");
    const { generateWhatsAppCallSheetUrl } = await import("@/lib/whatsapp");
    const sheet = (extra: object) => ({
      id: "cs", projectId: "pr", title: "Day 1", shootDate: "Sunday 15 November 2026", generalCallTime: "06:30 AM",
      locationName: "Studio", locationAddress: "1 Jalan Test", crewJson: "[]",
      project: { id: "pr", title: "T55", projectNumber: "PJ-1", discipline: "PHOTOGRAPHY", status: "SHOOTING", tenant: { id: "t", name: "Studio", slug: "lumina-cine" }, shotItems: [] },
      ...extra,
    });
    const solar = { sunrise: "07:05 AM", sunset: "07:15 PM", dawn: "06:42 AM", dusk: "07:38 PM", goldenHourMorning: "07:05 AM - 07:45 AM", goldenHourEvening: "06:35 PM - 07:15 PM" };
    const draw = async (extra: object) => words(renderToStaticMarkup(await asPage(createElement(CallSheetShell, { callSheet: sheet(extra) as never, solarTimes: solar as never, whatsappUrl: "#", whatsappPreview: "" }), "/lumina-cine/set-hud/cs")));
    const none = await draw({ weatherSummary: "Production shoot schedule", temperature: "21°C" });
    harness.assert(none.includes("No hospital added"), "None entered: it says so", none.slice(0, 200));
    harness.assert(none.includes("No parking notes added"), "No parking notes: it says so");
    harness.assert(!/(?<!Nearest )Emergency Hospital/.test(none), 'Nothing invented: "Emergency Hospital" as the name');
    for (const made of ["Level 1 Trauma", "911", "Production shoot schedule", "21°C", "Clear", "Free on-site parking", "Bay 2"])
      harness.assert(!none.includes(made), `Nothing invented: "${made}"`);
    const entered = await draw({ hospitalName: "Hospital Kuala Lumpur", hospitalAddress: "Jalan Pahang" });
    harness.assert(entered.includes("Hospital Kuala Lumpur") && entered.includes("Jalan Pahang") && !entered.includes("No hospital added"), "Entered: name and address");

    const message = generateWhatsAppCallSheetUrl({ ...sheet({ weatherSummary: "Production shoot schedule", temperature: "21°C" }), shootDate: new Date("2026-11-15T00:00:00Z") } as never).previewText;
    harness.assert(!/Weather|Production shoot schedule/.test(message), "The WhatsApp call sheet has no weather");
    harness.assert(!read("lib/bookings/project-promotion.ts").includes("weatherSummary"), "A new shoot day stores nothing as weather");

    const form = read("components/admin/projects/project-workspace.tsx");
    harness.assert(form.includes("Nearest hospital (optional)") && form.includes("Hospital address (optional)") && /hospitalName: ""/.test(form), "The shoot day form asks for the hospital");
  });

  await harness.test("T55-DELIVERY-01: no delivery promise the studio didn't make", async () => {
    const staff = [read("app/[tenantSlug]/admin/schedule/[bookingId]/page.tsx"), read("components/admin/schedule/shoot-details-dialog.tsx")];
    const client = read("components/account/client-booking-detail-view.tsx");
    for (const made of ["5–7 business days", "Standard digital softcopy", "Standard photo package", "High-resolution digital files & proofing vault"])
      harness.assert(![...staff, client].some((f) => f.includes(made)), `No "${made}"`);
    harness.assert(staff.every((f) => f.includes("Not agreed yet")), "Staff see 'Not agreed yet'");
    harness.assert(client.split("To be confirmed by the studio").length - 1 >= 2, "The client sees 'To be confirmed by the studio'");
    const brief = staff[1] ?? "";
    harness.assert(brief.includes("package?.deliverables ? `📦") && brief.includes("package?.turnaround ? `⏳"), "The WhatsApp brief leaves out what isn't agreed");
  });
}
