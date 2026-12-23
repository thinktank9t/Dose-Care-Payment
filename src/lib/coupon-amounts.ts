/** Whole-taka discount. Matches `_coupon_amounts` in the coupon migration. */
export function couponAmounts(
  listAmount: number,
  kind: "percent" | "fixed",
  value: number,
): { discountAmount: number; amountDue: number } {
  const discountAmount =
    kind === "percent"
      ? Math.round((listAmount * value) / 100)
      : Math.min(value, listAmount);
  return { discountAmount, amountDue: listAmount - discountAmount };
}
