import { expect, test } from "@playwright/test";
import { resetBackend, signInAs, signOut } from "./helpers";

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => {
  await resetBackend(page);
  await signOut(page);
});

test("signed-out visitors land on the public page; Google unlocks the app", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/bn\/premium$/);
  await page.getByTestId("nav-sign-in").click();
  await expect(page).toHaveURL(/\/bn\/sign-in\?next=%2F$/);
  await page.getByTestId("google-sign-in").click();
  await expect(page).toHaveURL(/\/bn$/);
  await expect(page.getByTestId("onboarding")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ডোজ");
  await page.goto("/bn/get-premium");
  await expect(page.getByTestId("nav-get-premium")).toHaveAttribute("aria-current", "page");
});

test("the homepage title names Dose Care; Get Premium keeps Premium", async ({ page }) => {
  const ogTitle = page.locator('meta[property="og:title"]');
  const description = page.locator('meta[name="description"]');

  await page.goto("/");
  await expect(page).toHaveTitle("ডোজ কেয়ার — ওষুধের রিমাইন্ডার");
  await expect(ogTitle).toHaveAttribute("content", "ডোজ কেয়ার — ওষুধের রিমাইন্ডার");

  await page.getByTestId("lang-en").click();
  await expect(page).toHaveTitle("Dose Care — Medicine Reminder");
  await expect(description).toHaveAttribute("content", /^Medication reminders for families/);

  await page.goto("/en/privacy");
  await expect(page).toHaveTitle(/ · Dose Care$/);

  await signInAs(page, "user", "/en/get-premium");
  await expect(page).toHaveTitle("Get Premium · Dose Care");
  await expect(ogTitle).toHaveAttribute("content", "Dose Care Premium");
  await expect(description).toHaveAttribute("content", /Premium adds/);
});

test("protected pages redirect to sign-in and back after Google sign-in", async ({ page }) => {
  await page.goto("/en/pay");
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fpay$/);
  await page.getByTestId("google-sign-in").click();
  await expect(page).toHaveURL(/\/en\/get-premium$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Get Premium");

  await page.goto("/en/account");
  await expect(page.getByTestId("plan-card")).toHaveAttribute("data-plan-status", "free");
  await expect(page.getByTestId("plan-title")).toHaveText("Free plan");
  await expect(page.getByTestId("plan-line")).toHaveCount(0);
});

test("a pay link opens Get Premium, and a claim shows on the account page", async ({ page }) => {
  await signInAs(page, "user", "/en/pay?plan=monthly");
  await expect(page).toHaveURL(/\/en\/get-premium\?plan=monthly$/);
  await expect(page.getByTestId("claim-plan-monthly")).toBeChecked();

  await page.getByTestId("claim-trx").fill("abc123xy9z");
  await expect(page.getByTestId("claim-trx")).toHaveValue("ABC123XY9Z");
  await page.getByTestId("claim-submit").click();
  // The result stays on the success card so the Play badge is available.
  await expect(page.getByTestId("claim-success-toast")).toBeVisible();
  await expect(page.getByTestId("claim-success")).toBeVisible();
  await expect(page.getByTestId("claim-play-store-link")).toBeVisible();
  await page.getByTestId("claim-open-billing").click();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByTestId("plan-card")).toHaveAttribute("data-plan-status", "active");
  await expect(page.getByTestId("plan-title")).toHaveText("Premium");
  const row = page.getByTestId("payment-row").filter({ hasText: "ABC123XY9Z" });
  await expect(row).toContainText("Verified");

  await page.goto("/en/get-premium?plan=monthly");
  await page.getByTestId("claim-trx").fill("ABC123XY9Z");
  await page.getByTestId("claim-submit").click();
  // A refused claim is a toast too, and the form stays put to be corrected.
  await expect(page.getByTestId("claim-error")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/get-premium\?plan=monthly$/);
});

test("non-admin cannot open the admin dashboard", async ({ page }) => {
  await signInAs(page, "user", "/en/admin/payments");
  await expect(page.getByTestId("admin-forbidden")).toBeVisible();
  await expect(page.getByTestId("admin-row")).toHaveCount(0);
});

test("language switch keeps the current page and query", async ({ page }) => {
  await page.goto("/en/sign-in?next=%2Fpay");
  await page.getByTestId("lang-bn").click();
  await expect(page).toHaveURL(/\/bn\/sign-in\?next=%2Fpay$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.getByTestId("google-sign-in")).toHaveText("গুগল দিয়ে চালিয়ে যান");

  await signInAs(page, "user", "/bn");
  await expect(page).toHaveURL(/\/bn$/);
  await expect(page.getByTestId("onboarding")).toBeVisible();

  await page.goto("/bn/get-premium");
  await page.getByTestId("lang-en").click();
  await expect(page).toHaveURL(/\/en\/get-premium$/);
});

test("Bangla account page uses the app's plan strings", async ({ page }) => {
  await signInAs(page, "user", "/bn/account");
  await expect(page.getByText("আপনার প্ল্যান")).toBeVisible();
  await expect(page.getByTestId("plan-title")).toHaveText("ফ্রি প্ল্যান");
});

test("404 is localised", async ({ page }) => {
  await signInAs(page, "user", "/bn");
  const res = await page.goto("/bn/does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("পাতাটি পাওয়া যায়নি");
});

test("Get Premium links a signed-in person to billing, and status check requires sign-in", async ({ page }) => {
  await signInAs(page, "user", "/en/get-premium");
  await page.getByTestId("link-check-status").filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByTestId("plan-card")).toBeVisible();

  // The email lookup is not a public page. A signed-out visit goes to sign-in.
  await signOut(page);
  await page.goto("/en/check-status");
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fcheck-status$/);
});
