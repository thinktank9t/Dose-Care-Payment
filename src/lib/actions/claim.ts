"use server";

import { revalidatePath } from "next/cache";
import { isFakeBackend, premiumComingSoon } from "@/lib/env";
import { getCurrentUser, getSession } from "@/lib/auth/session";
import { recordFakeClaim, redeemFakeCoupon, quoteFakeOffer } from "@/lib/data/fake-repo";
import { getRepo } from "@/lib/data/repo";
import { bdtPrices, isPlanPeriod } from "@/lib/plans";
import type { ClaimPlan, ClaimResult } from "@/lib/premium-claim";
import { fetchActivePlans, isClaimCode } from "@/lib/premium-claim";
import { supabaseAnon } from "@/lib/supabase/anon";
import { supabaseServer } from "@/lib/supabase/server";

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
export type PremiumQuote = {
  code: string;
  listAmount: number;
  discountAmount: number;
  amountDue: number;
};

/** The signed-in person's price for a plan, after at most one coupon. */
export async function quoteOffer(input: {
  period: string;
  code: string;
}): Promise<PremiumQuote | null> {
  if (!isPlanPeriod(input.period)) return null;
  if (isFakeBackend()) return quoteFakeOffer(input);
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("quote_premium_offer", {
    p_period: input.period,
    p_code: input.code.trim() || null,
  });
  if (error || !data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const list = Number(row.list_amount);
  const due = Number(row.amount_due);
  if (!Number.isFinite(list)) return null;
  return {
    code: String(row.code ?? "NONE"),
    listAmount: list,
    discountAmount: Number(row.discount_amount ?? 0),
    amountDue: Number.isFinite(due) ? due : list,
  };
}

const COMING_SOON: ClaimResult = {
  code: "INVALID_INPUT",
  message: "Premium is coming soon.",
};

/** A 100% coupon. No transaction id. */
export async function redeemOffer(input: {
  period: string;
  code: string;
}): Promise<ClaimResult> {
  if (premiumComingSoon()) return COMING_SOON;
  if (isFakeBackend()) {
    const session = await getSession();
    if (!session) return { code: "USER_NOT_FOUND" };
    return redeemFakeCoupon({
      authId: session.authId,
      name: session.name,
      email: session.email ?? "",
      period: input.period,
      code: input.code,
    });
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("redeem_premium_coupon", {
    p_period: input.period,
    p_code: input.code.trim() || null,
  });
  if (error) return { code: "TRANSPORT", message: error.message };
  const result = (data ?? {}) as ClaimResult;
  if (result.code === "SUCCESS") revalidatePath("/", "layout");
  return result;
}

export async function submitClaim(input: {
  email: string;
  trxId: string;
  amount: number;
  period: string;
  code?: string;
}): Promise<ClaimResult> {
  if (premiumComingSoon()) return COMING_SOON;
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
      code: input.code,
    });
    if (faked.code === "SUCCESS") revalidatePath("/", "layout");
    return faked;
  }

  const { data, error } = await supabaseAnon().rpc("claim_with_offer", {
    p_email: input.email,
    p_trx_id: input.trxId,
    p_amount: input.amount,
    p_period: input.period,
    p_code: input.code?.trim() || null,
  });
  if (error) return { code: "TRANSPORT", message: error.message };
  const result = (data ?? {}) as ClaimResult;
  if (result.code === "SUCCESS") {
    revalidatePath("/", "layout");
    return result;
  }
  if (result.code === "WAITING") {
    revalidatePath("/", "layout");
    return { ...result, saved: true };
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
