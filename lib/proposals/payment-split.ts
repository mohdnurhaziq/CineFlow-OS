/** "30% deposit · 70% before final files": a proposal's payment plan, from the share the studio chose. */
export function paymentSplitLabel(depositPercentage: number): string {
  const deposit = Math.round(depositPercentage * 100) / 100;
  if (deposit >= 100) return "Paid in full when you sign";
  const rest = Math.round((100 - deposit) * 100) / 100;
  return `${deposit}% deposit · ${rest}% before final files`;
}
