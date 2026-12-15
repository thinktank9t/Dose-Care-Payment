import { supabaseAnon } from "@/lib/supabase/anon";

/**
 * The bKash number users send money to, from NEXT_PUBLIC_BKASH_NUMBER.
 * No fallback: a made-up default would send real money to a stranger, so an
 * unset number makes the form refuse payments instead.
 */
export const BKASH_NUMBER = process.env.NEXT_PUBLIC_BKASH_NUMBER?.trim() || "";

/** A row of `plans`. `amount` is BDT; `duration` is a Postgres interval. */
export type ClaimPlan = {
  period: string;
  amount: number;
  duration: string;
};

export const CLAIM_CODES = [
  "SUCCESS",
  "INVALID_INPUT",
  "USER_NOT_FOUND",
  "ANONYMOUS_USER",
  "NOT_EXIST",
  "ALREADY_ACTIVATED",
  "ALREADY_USED",
  "AMOUNT_MISSING",
  "AMOUNT_MISMATCH",
  "NOT_A_PLAN_PRICE",
  "TOO_OLD",
  "COUPON_INVALID",
  "COUPON_LIMIT",
  "NOT_FREE",
] as const;

export type ClaimCode = (typeof CLAIM_CODES)[number];

export type ClaimResult = {
  code: string;
  message?: string;
  plan_period?: string;
  premium_until?: string;
  /**
   * Set by the server action, not the database: the payment has not arrived
   * yet, but the request is waiting in the person's billing list.
   */
  saved?: boolean;
};

/** Message key under the `getPremium` namespace for each documented code. */
export const CLAIM_CODE_KEY: Record<ClaimCode, string> = {
  SUCCESS: "codeSuccess",
  INVALID_INPUT: "codeInvalidInput",
  USER_NOT_FOUND: "codeUserNotFound",
  ANONYMOUS_USER: "codeAnonymousUser",
  NOT_EXIST: "codeNotExist",
  ALREADY_ACTIVATED: "codeAlreadyActivated",
  ALREADY_USED: "codeAlreadyUsed",
  AMOUNT_MISSING: "codeAmountMissing",
  AMOUNT_MISMATCH: "codeAmountMismatch",
  NOT_A_PLAN_PRICE: "codeNotAPlanPrice",
  TOO_OLD: "codeTooOld",
  COUPON_INVALID: "codeCouponInvalid",
  COUPON_LIMIT: "codeCouponLimit",
  NOT_FREE: "codeNotFree",
};

export function isClaimCode(value: string): value is ClaimCode {
  return (CLAIM_CODES as readonly string[]).includes(value);
}

/**
 * Active plans, cheapest first. RLS already hides inactive rows, so the
 * select stays to the three columns the page renders.
 */
export async function fetchActivePlans(): Promise<ClaimPlan[]> {
  const { data, error } = await supabaseAnon()
    .from("plans")
    .select("period, amount, duration")
    .order("amount");

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    period: String(row.period),
    amount: Number(row.amount),
    duration: String(row.duration ?? ""),
  }));
}

export type DurationParts = { count: number; unit: "day" | "week" | "month" | "year" };

/**
 * Postgres renders intervals as "1 mon", "1 year", "30 days". Parse the first
 * unit so the UI can say it in the reader's language; null means "show as is".
 */
export function parseDuration(interval: string): DurationParts | null {
  const m = /(\d+)\s*(day|week|mon|year)/i.exec(interval);
  if (!m) return null;
  const unit = m[2].toLowerCase();
  return {
    count: Number(m[1]),
    unit: unit === "mon" ? "month" : (unit as DurationParts["unit"]),
  };
}

const DAYS_IN: Record<DurationParts["unit"], number> = {
  day: 1,
  week: 7,
  month: 30,
  year: 365,
};

/** Roughly how long a plan lasts, for ordering and price-per-day maths. */
export function planDays(plan: ClaimPlan): number {
  const parsed = parseDuration(plan.duration);
  return parsed ? parsed.count * DAYS_IN[parsed.unit] : 0;
}

/** Shortest period first — the usual pricing-page order, and our baseline. */
export function byDuration(a: ClaimPlan, b: ClaimPlan): number {
  return planDays(a) - planDays(b);
}

/**
 * Calendar months the plan covers. Monthly is 1 and yearly is 12, matching
 * the cards ("lasts 1 month", "lasts 12 months"), not a 30-day or 365-day count.
 */
export function planMonths(plan: ClaimPlan): number {
  if (plan.period === "monthly") return 1;
  if (plan.period === "yearly") return 12;
  const parsed = parseDuration(plan.duration);
  if (!parsed) return 0;
  if (parsed.unit === "year") return parsed.count * 12;
  if (parsed.unit === "month") return parsed.count;
  return 0;
}

/** How much a longer plan saves against repeating the shortest one. */
export function savingAgainstShortest(plan: ClaimPlan, plans: ClaimPlan[]): number {
  const rated = plans.filter((p) => planMonths(p) > 0);
  if (rated.length === 0) return 0;
  const baseline = rated.reduce((a, b) => (planMonths(a) <= planMonths(b) ? a : b));
  const baseMonths = planMonths(baseline);
  const months = planMonths(plan);
  if (!baseMonths || months <= baseMonths || months % baseMonths !== 0) return 0;
  return Math.max(0, baseline.amount * (months / baseMonths) - plan.amount);
}

/**
 * Best value is the cheapest per month, not the cheapest sticker price.
 * A yearly plan can cost more up front and still win.
 */
export function bestValuePeriod(plans: ClaimPlan[]): string | null {
  const rated = plans.filter((p) => planMonths(p) > 0);
  if (rated.length < 2) return null;
  return rated.reduce((best, p) =>
    p.amount / planMonths(p) < best.amount / planMonths(best) ? p : best,
  ).period;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}
