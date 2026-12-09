import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogDetail, catalogForm, catalogQuery } from "../../src/lib/care/catalog";

test("catalogQuery strips filter syntax and wildcards", () => {
  assert.equal(catalogQuery("  na%pa_ "), "na pa");
  assert.equal(catalogQuery("a,name.ilike.(x)"), "a name.ilike. x");
  assert.equal(catalogQuery("%"), "");
  assert.equal(catalogQuery("নাপা"), "নাপা");
});

test("catalogForm maps the catalog's free text to the four shapes", () => {
  assert.equal(catalogForm("Tablet"), "tablet");
  assert.equal(catalogForm("chewable_tablet"), "tablet");
  assert.equal(catalogForm("soft_gel_capsule"), "capsule");
  assert.equal(catalogForm("Powder for Suspension"), "liquid");
  assert.equal(catalogForm("Pediatric Drops"), "liquid");
  assert.equal(catalogForm("Syrup"), "liquid");
  assert.equal(catalogForm("iv_infusion"), "injection");
  assert.equal(catalogForm("IM/IV Injection"), "injection");
});

test("catalogForm leaves shapes the app does not draw alone", () => {
  for (const form of [null, "", "Cream", "Eye Drop", "Nasal Spray", "Inhalation Capsule", "Nebuliser Suspension", "Suppository"]) {
    assert.equal(catalogForm(form), null, String(form));
  }
});

test("catalogDetail joins what the row has", () => {
  const row = { id: 1, name: "Napa 500", nameBn: null, company: null };
  assert.equal(catalogDetail({ ...row, generic: "Paracetamol", strength: "500mg", form: "tablet" }), "Paracetamol · 500mg · Tablet");
  assert.equal(catalogDetail({ ...row, generic: null, strength: null, form: "eye_drop" }), "Eye drop");
  assert.equal(catalogDetail({ ...row, generic: null, strength: null, form: null }), "");
});
