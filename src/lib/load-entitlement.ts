import "server-only";
import { cache } from "react";
import { getCurrentUser, getSession } from "@/lib/auth/session";
import { getRepo } from "@/lib/data/repo";
import { deriveEntitlement, guestEntitlement, type Entitlement } from "@/lib/entitlement";

export type CareSession = { name: string; email: string | null };

/**
 * Signed-in plan for the care surface. A missing trial row leaves the
 * account Free rather than guessing a trial. A failed lookup stays
 * unconfirmed, so paid features stay locked.
 */
export const loadCareSession = cache(
  async (): Promise<{ session: CareSession | null; entitlement: Entitlement }> => {
    try {
      const current = await getCurrentUser();
      if (!current) return { session: null, entitlement: guestEntitlement() };
      const trialEndsAt = await (await getRepo()).getTrialEndsAt(current.user.id);
      return {
        session: { name: current.session.name, email: current.session.email },
        entitlement: deriveEntitlement(
          {
            plan: current.user.plan,
            premiumUntil: current.user.premium_until,
            planPeriod: current.user.plan_period,
          },
          trialEndsAt,
        ),
      };
    } catch {
      try {
        const session = await getSession();
        if (!session) return { session: null, entitlement: guestEntitlement() };
        return {
          session: { name: session.name, email: session.email },
          entitlement: guestEntitlement(),
        };
      } catch {
        return { session: null, entitlement: guestEntitlement() };
      }
    }
  },
);
