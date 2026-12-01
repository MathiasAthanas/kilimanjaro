/**
 * Money maths for invoice lines that carry their own discount or waiver. Amounts are handled in whole cents.
 * A line owes amount - discountAmount - waivedAmount. The invoice owes the sum of that, less any whole-invoice discount.
 */

export type MoneyLike = { toString(): string } | number | string | null | undefined;

export type AdjustableLine = {
  id?: string;
  feeCategoryName: string;
  amount: MoneyLike;
  discountAmount?: MoneyLike;
  waivedAmount?: MoneyLike;
};

export const toCents = (value: MoneyLike): number => Math.round(Number(value ?? 0) * 100);
export const fromCents = (value: number): number => Math.round(value) / 100;

export function lineNetCents(line: AdjustableLine): number {
  return Math.max(0, toCents(line.amount) - toCents(line.discountAmount) - toCents(line.waivedAmount));
}

/** Everything taken off at line level (discounts plus waivers). */
export function lineAdjustmentsCents(lines: AdjustableLine[]): number {
  return lines.reduce((sum, l) => sum + toCents(l.discountAmount) + toCents(l.waivedAmount), 0);
}

/** subtotal - line discounts - line waivers - whole-invoice discount, never below zero. */
export function invoiceTotalCents(lines: AdjustableLine[], invoiceDiscount: MoneyLike): number {
  const subtotal = lines.reduce((sum, l) => sum + toCents(l.amount), 0);
  return Math.max(0, subtotal - lineAdjustmentsCents(lines) - toCents(invoiceDiscount));
}

/**
 * The rows the invoice PDF prints: each fee at its full price with what has been paid against it (earliest line first),
 * followed by one negative row per line discount, line waiver and the whole-invoice discount.
 * The Balance column adds up to the invoice's outstanding balance.
 */
export function pdfRows(lines: AdjustableLine[], invoiceDiscount: MoneyLike, paid: MoneyLike) {
  let remaining = toCents(paid);
  const rows: Array<{ name: string; amount: number; paid: number; balance: number }> = [];
  const adjustments: typeof rows = [];
  for (const line of lines) {
    const net = lineNetCents(line);
    const take = Math.min(remaining, net);
    remaining -= take;
    const amount = toCents(line.amount);
    rows.push({ name: line.feeCategoryName, amount: fromCents(amount), paid: fromCents(take), balance: fromCents(amount - take) });
    const discount = toCents(line.discountAmount);
    if (discount > 0) adjustments.push({ name: `Discount: ${line.feeCategoryName}`, amount: -fromCents(discount), paid: 0, balance: -fromCents(discount) });
    const waived = toCents(line.waivedAmount);
    if (waived > 0) adjustments.push({ name: `Waived: ${line.feeCategoryName}`, amount: -fromCents(waived), paid: 0, balance: -fromCents(waived) });
  }
  const whole = toCents(invoiceDiscount);
  if (whole > 0) adjustments.push({ name: 'Discount', amount: -fromCents(whole), paid: 0, balance: -fromCents(whole) });
  return [...rows, ...adjustments];
}
