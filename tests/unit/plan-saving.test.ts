import { test } from "node:test";
import assert from "node:assert/strict";
import { savingAgainstShortest, type ClaimPlan } from "../../src/lib/premium-claim";

const plans: ClaimPlan[] = [
  { period: "monthly", amount: 299, duration: "1 mon" },
  { period: "yearly", amount: 2999, duration: "1 year" },
];

test("yearly saving is twelve monthly payments minus the yearly price", () => {
  assert.equal(savingAgainstShortest(plans[1], plans), 589);
});

test("the monthly plan does not advertise a saving against itself", () => {
  assert.equal(savingAgainstShortest(plans[0], plans), 0);
});
