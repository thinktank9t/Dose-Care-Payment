export type PlanPeriod = "monthly" | "yearly";

export const PLAN_PERIODS: readonly PlanPeriod[] = ["monthly", "yearly"];

export function isPlanPeriod(value: unknown): value is PlanPeriod {
  return value === "monthly" || value === "yearly";
}

function readBdt(name: string): number {
  const raw = process.env[name];
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/**
 * BDT prices come from env so ops can set them without a deploy of copy.
 * A value of 0 means "not configured yet" — the UI shows a TODO marker and
 * the server refuses submissions until it is set.
 */
export function bdtPrices(): Record<PlanPeriod, number> {
  return {
    monthly: readBdt("NEXT_PUBLIC_PRICE_MONTHLY_BDT"),
    yearly: readBdt("NEXT_PUBLIC_PRICE_YEARLY_BDT"),
  };
}

/**
 * Feature comparison. Matches the phone: medicines, reminders, on-screen
 * history, and caring for someone stay free. Premium adds one caregiver,
 * up to 5 prescriptions, and PDF export.
 */
export type FeatureValue = "included" | "none" | "unlimited" | { people: number } | { upTo: number };
export const FEATURE_ROWS: readonly {
  key: "reminders" | "history" | "pdf" | "caregivers" | "prescriptions" | "patients";
  free: FeatureValue;
  premium: FeatureValue;
}[] = [
  { key: "reminders", free: "included", premium: "included" },
  { key: "history", free: "included", premium: "included" },
  { key: "pdf", free: "none", premium: "included" },
  { key: "caregivers", free: "none", premium: { people: 1 } },
  { key: "prescriptions", free: "none", premium: { upTo: 5 } },
  { key: "patients", free: "included", premium: "included" },
];
