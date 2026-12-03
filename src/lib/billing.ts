import "server-only";

import { isFakeBackend } from "@/lib/env";
import { getRepo } from "@/lib/data/repo";
import type { ClaimRow } from "@/lib/data/types";
import {
  entriesFromRequests,
  entryFromLastPayment,
  fetchPremiumStatus,
  type BillingEntry,
} from "@/lib/premium-status";

function fromClaim(row: ClaimRow): BillingEntry {
  const text = row.status.toLowerCase();
  const status: BillingEntry["status"] =
    text === "verified" || text === "approved" || text === "success"
      ? "verified"
      : text === "rejected" || text === "declined"
        ? "rejected"
        : "pending";
  return {
    id: row.id,
    trxId: row.trx_id,
    amount: row.amount,
    status,
    at: row.created_at,
    note: row.note,
  };
}

/**
 * The account list and the status card describe the same payment.
 * A claim list on the status payload wins. Otherwise the queue of
 * `pending_claims` wins, and a lone last payment is the remainder.
 */
export async function billingForUser(user: {
  id: string;
  email: string | null;
}): Promise<BillingEntry[]> {
  const repo = await getRepo();
  if (isFakeBackend() || !user.email) {
    return (await repo.listClaimsForUser(user.id)).map(fromClaim);
  }

  try {
    const status = await fetchPremiumStatus(user.email);
    const listed = entriesFromRequests(status);
    if (listed.length > 0) return listed;
    const queued = (await repo.listClaimsForUser(user.id)).map(fromClaim);
    if (queued.length > 0) return queued;
    const last = entryFromLastPayment(status);
    return last ? [last] : [];
  } catch {
    return (await repo.listClaimsForUser(user.id)).map(fromClaim);
  }
}
