/**
 * Human-readable labels for the codes stored in the database (HYBRID, QR_CODE, ON_SHOOT…),
 * so the UI never shows a raw code. Safe to import from client and server code.
 */

/** "STUDIO_PORTRAIT" or "studio-portrait" -> "Studio portrait". The fallback for unknown codes. */
export function humanize(code: string | null | undefined): string {
  if (!code) return "";
  const words = code.replace(/[_-]+/g, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function lookup(map: Record<string, string>) {
  return (code: string | null | undefined) => (code ? map[code] ?? humanize(code) : "");
}

/**
 * A scene or shot number without a typed-in prefix: "SCENE 1", "Scene 1" and "1" all give "1",
 * so a label can write "Scene {n}" without doubling the word.
 */
export function bareNumber(value: string | number | null | undefined, word: "scene" | "shot"): string {
  const text = String(value ?? "").trim();
  return text.replace(new RegExp(`^${word}\\b[\\s#:.-]*`, "i"), "") || text;
}

export const DISCIPLINE_LABELS: Record<string, string> = {
  PHOTOGRAPHY: "Photography",
  VIDEOGRAPHY: "Videography",
  HYBRID: "Photo & video",
  UNIVERSAL: "Any discipline",
};
export const disciplineLabel = lookup(DISCIPLINE_LABELS);

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  QR_CODE: "QR / bank transfer",
  BANK_TRANSFER: "Bank transfer",
  CASH: "Cash",
  CARD: "Card / FPX",
};
export const paymentMethodLabel = lookup(PAYMENT_METHOD_LABELS);

export const MILESTONE_TITLES: Record<string, string> = {
  BOOKING_DEPOSIT: "Booking deposit",
  BOOKING_BALANCE: "Session balance",
  // No share in the name: a proposal's deposit is whatever the studio chose (10 to 100%).
  RETAINER_50: "Project retainer",
  FINAL_BALANCE_50: "Project final balance",
  PRINT_FRAME_ORDER: "Print & frame order",
  CUSTOM: "Invoice",
};
export const milestoneLabel = lookup(MILESTONE_TITLES);

/** Installment title for lists where multiple milestone invoices share a booking or proposal. */
export function milestoneInstallmentLabel(type: string | null | undefined): string {
  switch (type) {
    case "BOOKING_DEPOSIT":
      return "Deposit (1 of 2)";
    case "BOOKING_BALANCE":
      return "Session balance (2 of 2)";
    case "RETAINER_50":
      return "Retainer (1 of 2)";
    case "FINAL_BALANCE_50":
      return "Final balance (2 of 2)";
    default:
      return milestoneLabel(type);
  }
}

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  PENDING: "Unpaid",
  OVERDUE: "Overdue",
  PENDING_VERIFICATION: "Awaiting verification",
  PAID: "Paid",
  REJECTED: "Slip rejected",
  VOID: "Cancelled",
};
export const invoiceStatusLabel = lookup(INVOICE_STATUS_LABELS);

export const GEAR_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  ON_SHOOT: "On a shoot",
  MAINTENANCE: "In repair",
};
export const gearStatusLabel = lookup(GEAR_STATUS_LABELS);

export const CONDITION_LABELS: Record<string, string> = {
  EXCELLENT: "Excellent",
  GOOD: "Good",
  FAIR: "Fair",
  MAINTENANCE_NEEDED: "Needs maintenance",
  DAMAGED: "Damaged",
};
export const conditionLabel = lookup(CONDITION_LABELS);

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  RESERVED: "Reserved",
  CHECKED_OUT: "Checked out",
  RETURNED: "Returned",
};
export const reservationStatusLabel = lookup(RESERVATION_STATUS_LABELS);

/** What the staff side of a studio is called for this person: only its owner (or the platform's) runs it. */
export function staffAreaName(isOwner: boolean): "Studio admin" | "Studio team" {
  return isOwner ? "Studio admin" : "Studio team";
}

/**
 * The studio's staff side, for a browser tab: "Lumina CineWorks Studio Admin", and "Haz Studio Admin"
 * rather than "Haz Studio Studio Admin". "… Team" for someone who isn't its owner. Pages ask through
 * staffTabName (lib/auth/tab-name.ts), which knows who is looking.
 */
export function studioAdminName(name: string | null | undefined, isOwner = true): string {
  const studio = name?.trim();
  const area = isOwner ? "Admin" : "Team";
  if (!studio) return `Studio ${area}`;
  return /\bstudios?$/i.test(studio) ? `${studio} ${area}` : `${studio} Studio ${area}`;
}
