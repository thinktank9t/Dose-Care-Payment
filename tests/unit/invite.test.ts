import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyInviteError, classifyJoinError, classifyRemoveError, newInviteCode } from "../../src/lib/care/invite";

test("a caregiver-slot denial stays distinct from a full slot", () => {
  assert.equal(
    classifyInviteError("Adding a caregiver needs Dose Care Premium", "42501"),
    "denied",
  );
  assert.equal(classifyInviteError("You can have only one caregiver", "42501"), "full");
  assert.equal(classifyInviteError("connection reset"), "failed");
});

test("a free owner's code is refused differently from a wrong code", () => {
  assert.equal(
    classifyJoinError("The account that shared this code is not on a trial or Premium"),
    "unavailable",
  );
  assert.equal(classifyJoinError("Invalid or expired invite code"), "bad");
});

test("removing a trial caregiver is locked, any other refusal is a failure", () => {
  assert.equal(classifyRemoveError("During your trial this caregiver cannot be removed"), "locked");
  assert.equal(classifyRemoveError("permission denied"), "failed");
});

test("a new invite code is 6 shareable characters", () => {
  const code = newInviteCode();
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal(code.includes("0"), false);
  assert.equal(code.includes("1"), false);
});
