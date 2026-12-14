import { test } from "node:test";
import assert from "node:assert/strict";
import { randomToken } from "../../src/lib/auth/google-identity";
import { googleTokenRequestBody } from "../../src/lib/auth/google-token";
import { classifyIdTokenError } from "../../src/lib/auth/google-id-token-error";

test("randomToken: hex of the requested length, fresh each time", () => {
  const a = randomToken();
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, randomToken());
  assert.match(randomToken(8), /^[0-9a-f]{16}$/);
});

test("Google token request uses the popup redirect_uri and auth-code grant", () => {
  const body = googleTokenRequestBody({ code: "4/abc", clientId: "id.apps", clientSecret: "s3cret" });
  assert.equal(body.get("code"), "4/abc");
  assert.equal(body.get("client_id"), "id.apps");
  assert.equal(body.get("client_secret"), "s3cret");
  assert.equal(body.get("redirect_uri"), "postmessage");
  assert.equal(body.get("grant_type"), "authorization_code");
});

test("Supabase sign-in errors map to friendly reasons", () => {
  assert.equal(
    classifyIdTokenError("Unacceptable audience in id_token: [498654919373-x.apps.googleusercontent.com]"),
    "audience",
  );
  assert.equal(classifyIdTokenError("Bad ID token"), "failed");
  assert.equal(classifyIdTokenError(undefined), "failed");
});
