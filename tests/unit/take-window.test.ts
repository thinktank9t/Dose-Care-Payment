import { test } from "node:test";
import assert from "node:assert/strict";
import { canMarkTaken, dayMark } from "../../src/lib/care/schedule";
import type { DoseLog, Medicine } from "../../src/lib/care/types";

const at = (h: number, m = 0) => new Date(2026, 11, 7, h, m);

test("a dose can be marked taken within six hours either side", () => {
  assert.equal(canMarkTaken("2026-12-07", "14:00", at(15, 45)), true);
  assert.equal(canMarkTaken("2026-12-07", "14:00", at(20, 0)), true);
  assert.equal(canMarkTaken("2026-12-07", "14:00", at(20, 1)), false);
  assert.equal(canMarkTaken("2026-12-07", "22:00", at(15, 45)), false);
  assert.equal(canMarkTaken("2026-12-07", "22:00", at(16, 0)), true);
  assert.equal(canMarkTaken("2026-12-06", "22:00", at(3, 0)), true);
  assert.equal(canMarkTaken("2026-12-06", "14:00", at(15, 45)), false);
});

const med = {
  id: "m1", name: "X", form: "tablet", amount: 1, color: "sky", condition: "", sideEffects: "",
  repeat: "daily", times: ["14:00", "22:00"], weekdays: [], intervalDays: 1, food: "either",
  startDate: "2026-12-01", endDate: null, alertSound: "chime", extraLoud: false, trackSupply: false,
  stock: 0, packSize: 0, refillAt: 0, paused: false,
} as Medicine;
const log = (date: string, time: string, status: DoseLog["status"]): DoseLog => ({ medicineId: "m1", date, time, status });

test("dayMark colours the day by what was taken and missed", () => {
  const now = at(15, 45);
  assert.equal(dayMark([med], [], "2026-12-06", now), "most");
  assert.equal(dayMark([med], [log("2026-12-06", "14:00", "taken"), log("2026-12-06", "22:00", "taken")], "2026-12-06", now), "all");
  assert.equal(dayMark([med], [log("2026-12-06", "14:00", "taken")], "2026-12-06", now), "some");
  // Today: the noon dose is taken and the night dose is not due yet.
  assert.equal(dayMark([med], [log("2026-12-07", "14:00", "taken")], "2026-12-07", now), "partial");
  // Today: the noon dose is missed, nothing taken.
  assert.equal(dayMark([med], [], "2026-12-07", now), "most");
  assert.equal(dayMark([med], [], "2026-12-07", at(9)), "today");
  assert.equal(dayMark([med], [], "2026-12-08", now), "future");
});
