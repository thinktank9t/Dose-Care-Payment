import type { PlanPeriod } from "./plans";

export type PlanColumns = {
  plan: string | null;
  premium_until: string | null;
  plan_period: string | null;
};

/**
 * Same Premium rule as the care screens: the plan word and a future end date.
 * A Premium word with no end date does not count. A past end date stays
 * "ended" even after the plan word is set back to free, so billing can show it.
 */
export type PlanStatus =
  | { kind: "free" }
  | { kind: "active"; period: PlanPeriod | null; until: Date }
  | { kind: "ended"; until: Date };

export function planStatus(user: PlanColumns, now: Date = new Date()): PlanStatus {
  const until = user.premium_until ? new Date(user.premium_until) : null;
  const period =
    user.plan_period === "monthly" || user.plan_period === "yearly"
      ? user.plan_period
      : null;

  if (user.plan === "premium" && until !== null && until.getTime() > now.getTime()) {
    return { kind: "active", period, until };
  }
  if (until !== null && until.getTime() <= now.getTime()) {
    return { kind: "ended", until };
  }
  return { kind: "free" };
}

export function isPremium(user: PlanColumns, now: Date = new Date()): boolean {
  return planStatus(user, now).kind === "active";
}
