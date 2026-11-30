/**
 * A booking's price and what is left after the deposit, as the client sees it. With no price on the
 * booking or its package, both are unknown: never shown as 0, and never as settled, unless the studio
 * has confirmed the balance paid.
 */
export function bookingPriceSummary(input: {
  sessionPrice: number | null | undefined;
  packagePrice: number | null | undefined;
  depositAmount: number;
  finalBalancePaid: boolean | null | undefined;
}): { total: number | null; remaining: number | null; state: "settled" | "pending" | "unknown" } {
  const total = input.sessionPrice ?? input.packagePrice ?? null;
  if (input.finalBalancePaid) return { total, remaining: 0, state: "settled" };
  if (total === null) return { total: null, remaining: null, state: "unknown" };
  const remaining = Math.max(0, Math.round((total - input.depositAmount) * 100) / 100);
  return { total, remaining, state: remaining === 0 ? "settled" : "pending" };
}
