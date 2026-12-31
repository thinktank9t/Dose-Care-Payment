import { expect, test, type Page } from "@playwright/test";
import { resetBackend, signInAs, signOut } from "./helpers";

const LISTING = "https://play.google.com/store/apps/details?id=com.thinktank.dosecare";

async function finishOnboarding(page: Page) {
  await expect(page.getByTestId("onboarding")).toBeVisible();
  await page.getByTestId("onboarding-skip").click();
  await page.locator("#setup-name").fill("Test");
  await page.getByTestId("onboarding-continue").click();
  await page.getByTestId("setup-age").fill("65");
  await page.getByTestId("onboarding-continue").click();
  await page.getByRole("button", { name: /myself|নিজের/i }).click();
  await page.getByTestId("onboarding-continue").click();
}

test.beforeEach(async ({ page }) => {
  await resetBackend(page);
  await signOut(page);
});

test("signed-out landing still offers the live Play listing", async ({ page }) => {
  await page.goto("/en/premium");
  const link = page.getByTestId("play-store-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", LISTING);
  await expect(page.getByRole("img", { name: /QR code for the Dose Care listing/i })).toBeVisible();
});

test("signed-in Profile keeps a Play Store entry", async ({ page }) => {
  await signInAs(page, "user", "/en/profile");
  await expect(page.getByTestId("profile-app")).toBeVisible();
  const link = page.getByTestId("profile-play-store-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", LISTING);
});

test("Today has no permanent store block; the phone banner dismisses and stays dismissed", async ({
  page,
  isMobile,
}) => {
  await signInAs(page, "user", "/en");
  await finishOnboarding(page);
  await page.goto("/en");
  await expect(page.getByTestId("profile-app")).toHaveCount(0);

  const banner = page.getByTestId("play-install-banner");
  if (!isMobile) {
    await expect(banner).toBeHidden();
    return;
  }

  await expect(banner).toBeVisible();
  await expect(page.getByTestId("play-banner-link")).toHaveAttribute("href", LISTING);
  await page.getByTestId("play-install-dismiss").click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("play-install-banner")).toHaveCount(0);
});
