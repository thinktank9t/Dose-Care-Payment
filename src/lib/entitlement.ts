import type { PlanPeriod } from "@/lib/plans";

/** Same three states the phone reads from `entitlement_state()`. */
export type EntitlementState = "free" | "trial" | "premium";

export type Entitlement = {
  /** False until the server has confirmed a signed-in account. */
  confirmed: boolean;
  state: EntitlementState;
  trialEndsAt: string | null;
  premiumEndsAt: string | null;
  planPeriod: PlanPeriod | null;
};

/** Premium prescription cap from the phone (Q-02). Free and trial store none. */
export const PRESCRIPTION_LIMIT = 5;

export function guestEntitlement(): Entitlement {
  return {
    confirmed: false,
    state: "free",
    trialEndsAt: null,
    premiumEndsAt: null,
    planPeriod: null,
  };
}

type PlanInput = {
  plan: string | null;
  premiumUntil: string | null;
  planPeriod: string | null;
};

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Premium wins while `plan` is premium and `premium_until` is still ahead.
 * Otherwise a future `trial_ends_at` is a trial. Anything else is free.
 * A leftover premium date with `plan = free` does not unlock anything.
 */
export function deriveEntitlement(
  user: PlanInput,
  trialEndsAt: string | null,
  now: Date = new Date(),
): Entitlement {
  const premiumEnd = parseDate(user.premiumUntil);
  const trialEnd = parseDate(trialEndsAt);
  const premium =
    user.plan === "premium" && premiumEnd !== null && premiumEnd.getTime() > now.getTime();
  const trial = !premium && trialEnd !== null && trialEnd.getTime() > now.getTime();
  const planPeriod =
    user.planPeriod === "monthly" || user.planPeriod === "yearly" ? user.planPeriod : null;

  return {
    confirmed: true,
    state: premium ? "premium" : trial ? "trial" : "free",
    trialEndsAt: trialEnd ? trialEnd.toISOString() : null,
    premiumEndsAt: premiumEnd ? premiumEnd.toISOString() : null,
    planPeriod,
  };
}

export function canUsePrescriptions(entitlement: Entitlement): boolean {
  return entitlement.confirmed && entitlement.state === "premium";
}

export function canExportPdf(entitlement: Entitlement): boolean {
  return entitlement.confirmed && entitlement.state === "premium";
}

/** Free cannot invite. Trial and Premium can, and the server still caps them at one. */
export function canInviteCaregiver(entitlement: Entitlement): boolean {
  return entitlement.confirmed && entitlement.state !== "free";
}

/** A trial locks the accepted caregiver in. Free may remove the paused link. Premium may replace them. */
export function canRemoveCaregiver(entitlement: Entitlement): boolean {
  return entitlement.confirmed && entitlement.state !== "trial";
}

/**
 * What the invite button may open. An existing code does not change this:
 * Free stays on the checkout sheet, and a trial always gets the warning first.
 */
export type InviteGate = "sign" | "premium" | "trial" | "open";

export function inviteGate(entitlement: Entitlement): InviteGate {
  if (!entitlement.confirmed) return "sign";
  if (entitlement.state === "premium") return "open";
  if (entitlement.state === "trial") return "trial";
  return "premium";
}

export function daysRemaining(iso: string | null, now: Date = new Date()): number {
  const end = parseDate(iso);
  if (!end) return 0;
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}
