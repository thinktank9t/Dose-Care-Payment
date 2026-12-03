"use server";

import { isFakeBackend } from "@/lib/env";
import { getSession } from "@/lib/auth/session";
import { recordFakeClaim } from "@/lib/data/fake-repo";
import { bdtPrices, isPlanPeriod } from "@/lib/plans";
import type { ClaimPlan, ClaimResult } from "@/lib/premium-claim";
import { fetchActivePlans } from "@/lib/premium-claim";
import { supabaseAnon } from "@/lib/supabase/anon";

/** Plans for the claim form. The fake backend has no `plans` table. */
export async function loadClaimPlans(): Promise<ClaimPlan[]> {
  if (isFakeBackend()) {
    const prices = bdtPrices();
    return [
      { period: "monthly", amount: prices.monthly, duration: "30 days" },
      { period: "yearly", amount: prices.yearly, duration: "365 days" },
    ].filter((plan) => plan.amount > 0);
  }
  return fetchActivePlans();
}

/**
 * The same `claim_premium` call the form used to make in the browser.
 * The fake backend records the claim so the account page can list it.
 */
export async function submitClaim(input: {
  email: string;
  trxId: string;
  amount: number;
  period: string;
}): Promise<ClaimResult> {
  if (isFakeBackend()) {
    const session = await getSession();
    if (!session) return { code: "USER_NOT_FOUND" };
    if (!isPlanPeriod(input.period)) return { code: "INVALID_INPUT" };
    return recordFakeClaim({
      authId: session.authId,
      name: session.name,
      email: input.email.trim() || session.email || "",
      trxId: input.trxId,
      amount: input.amount,
      period: input.period,
    });
  }

  const { data, error } = await supabaseAnon().rpc("claim_premium", {
    p_email: input.email,
    p_trx_id: input.trxId,
    p_amount: input.amount,
  });
  if (error) return { code: "TRANSPORT", message: error.message };
  return (data ?? {}) as ClaimResult;
}
