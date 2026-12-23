import { test } from "node:test";
import assert from "node:assert/strict";
import { couponAmounts } from "../../src/lib/coupon-amounts";

test("percent 100 is free", () => {
  assert.deepEqual(couponAmounts(500, "percent", 100), {
    discountAmount: 500,
    amountDue: 0,
  });
});

test("percent rounds to a whole taka", () => {
  assert.deepEqual(couponAmounts(333, "percent", 10), {
    discountAmount: 33,
    amountDue: 300,
  });
});

test("fixed discount cannot go below zero", () => {
  assert.deepEqual(couponAmounts(200, "fixed", 250), {
    discountAmount: 200,
    amountDue: 0,
  });
});
