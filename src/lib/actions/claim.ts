"use server";

import { revalidatePath } from "next/cache";
import { isFakeBackend } from "@/lib/env";
import { getCurrentUser, getSession } from "@/lib/auth/session";
import { recordFakeClaim } from "@/lib/data/fake-repo";
import { getRepo } from "@/lib/data/repo";
import { bdtPrices, isPlanPeriod } from "@/lib/plans";
import type { ClaimPlan, ClaimResult } from "@/lib/premium-claim";
import { fetchActivePlans, isClaimCode } from "@/lib/premium-claim";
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
    const faked = await recordFakeClaim({
      authId: session.authId,
      name: session.name,
      email: input.email.trim() || session.email || "",
      trxId: input.trxId,
      amount: input.amount,
      period: input.period,
    });
    if (faked.code === "SUCCESS") revalidatePath("/", "layout");
    return faked;
  }

  const { data, error } = await supabaseAnon().rpc("claim_premium", {
    p_email: input.email,
    p_trx_id: input.trxId,
    p_amount: input.amount,
  });
  if (error) return { code: "TRANSPORT", message: error.message };
  const result = (data ?? {}) as ClaimResult;
  if (result.code === "SUCCESS") {
    // The shell holds the plan; make the next page read it again.
    revalidatePath("/", "layout");
    return result;
  }
  if (isClaimCode(result.code)) return result;
  // Any other answer may be "not arrived yet, request kept". The billing
  // list is the proof: the form only sends the person there if it is listed.
  const saved = await claimIsWaiting(input.trxId);
  if (saved) revalidatePath("/", "layout");
  return { ...result, saved };
}

async function claimIsWaiting(trxId: string): Promise<boolean> {
  try {
    const current = await getCurrentUser();
    if (!current) return false;
    const wanted = trxId.trim().toUpperCase();
    const claims = await (await getRepo()).listClaimsForUser(current.user.id);
    return claims.some((claim) => claim.trx_id.trim().toUpperCase() === wanted);
  } catch {
    return false;
  }
}
