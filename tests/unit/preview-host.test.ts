import assert from "node:assert/strict";
import { test } from "node:test";
import { previewVercelRedirectUrl } from "../../src/lib/preview-host";

const gitDev = "dose-care-payment-git-dev-think-tank9.vercel.app";

test("preview vercel.app hosts redirect to the dev domain", () => {
  assert.equal(
    previewVercelRedirectUrl("preview", gitDev, "/en/account?x=1"),
    "https://dev.dose-care.com/en/account?x=1",
  );
  assert.equal(
    previewVercelRedirectUrl("preview", `${gitDev}:443`, "/bn"),
    "https://dev.dose-care.com/bn",
  );
});

test("the dev domain, production, and local do not redirect", () => {
  assert.equal(
    previewVercelRedirectUrl("preview", "dev.dose-care.com", "/en"),
    null,
  );
  assert.equal(
    previewVercelRedirectUrl("production", "dose-care-payment.vercel.app", "/en"),
    null,
  );
  assert.equal(previewVercelRedirectUrl(undefined, gitDev, "/en"), null);
});
