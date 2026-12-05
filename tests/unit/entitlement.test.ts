import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canExportPdf,
  canInviteCaregiver,
  canRemoveCaregiver,
  canUsePrescriptions,
  deriveEntitlement,
  guestEntitlement,
  inviteGate,
} from "../../src/lib/entitlement";

const now = new Date("2026-12-01T12:00:00Z");

test("no dates -> free, and paid features stay locked", () => {
  const entitlement = deriveEntitlement(
    { plan: "free", premiumUntil: null, planPeriod: null },
    null,
    now,
  );
  assert.equal(entitlement.state, "free");
  assert.equal(canUsePrescriptions(entitlement), false);
  assert.equal(canExportPdf(entitlement), false);
  assert.equal(canInviteCaregiver(entitlement), false);
});

test("future trial end -> trial, caregiver only", () => {
  const entitlement = deriveEntitlement(
    { plan: "free", premiumUntil: null, planPeriod: null },
    "2026-12-13T18:00:00Z",
    now,
  );
  assert.equal(entitlement.state, "trial");
  assert.equal(canInviteCaregiver(entitlement), true);
  assert.equal(canUsePrescriptions(entitlement), false);
  assert.equal(canExportPdf(entitlement), false);
});

test("past trial end -> free", () => {
  const entitlement = deriveEntitlement(
    { plan: "free", premiumUntil: null, planPeriod: null },
    "2026-11-30T18:00:00Z",
    now,
  );
  assert.equal(entitlement.state, "free");
});

test("premium with a future end wins over a running trial", () => {
  const entitlement = deriveEntitlement(
    { plan: "premium", premiumUntil: "2026-12-30T18:00:00Z", planPeriod: "monthly" },
    "2026-12-13T18:00:00Z",
    now,
  );
  assert.equal(entitlement.state, "premium");
  assert.equal(entitlement.planPeriod, "monthly");
  assert.equal(canUsePrescriptions(entitlement), true);
  assert.equal(canExportPdf(entitlement), true);
});

test("premium word with a past end does not unlock", () => {
  const entitlement = deriveEntitlement(
    { plan: "premium", premiumUntil: "2026-11-01T18:00:00Z", planPeriod: "yearly" },
    null,
    now,
  );
  assert.equal(entitlement.state, "free");
  assert.equal(canUsePrescriptions(entitlement), false);
});

test("a leftover premium date on a free plan does not unlock", () => {
  const entitlement = deriveEntitlement(
    { plan: "free", premiumUntil: "2026-12-30T18:00:00Z", planPeriod: "monthly" },
    null,
    now,
  );
  assert.equal(entitlement.state, "free");
});

test("a guest is unconfirmed and unlocks nothing", () => {
  const entitlement = guestEntitlement();
  assert.equal(entitlement.confirmed, false);
  assert.equal(canUsePrescriptions(entitlement), false);
  assert.equal(canInviteCaregiver(entitlement), false);
  assert.equal(inviteGate(entitlement), "sign");
});

test("invite gate ignores a stored code: free pays, trial warns, premium opens", () => {
  const free = deriveEntitlement({ plan: "free", premiumUntil: null, planPeriod: null }, null, now);
  const trial = deriveEntitlement(
    { plan: "free", premiumUntil: null, planPeriod: null },
    "2026-12-13T18:00:00Z",
    now,
  );
  const premium = deriveEntitlement(
    { plan: "premium", premiumUntil: "2026-12-30T18:00:00Z", planPeriod: "monthly" },
    null,
    now,
  );
  assert.equal(inviteGate(free), "premium");
  assert.equal(inviteGate(trial), "trial");
  assert.equal(inviteGate(premium), "open");
  assert.equal(canRemoveCaregiver(free), true);
  assert.equal(canRemoveCaregiver(trial), false);
  assert.equal(canRemoveCaregiver(premium), true);
});
