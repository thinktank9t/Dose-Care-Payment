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

async function expectSignedInPlay(page: Page, projectName: string) {
  await expect(page.locator("header").getByText("Dose Care", { exact: true })).toBeVisible();
  await expect(page.getByTestId("play-install-dismiss")).toHaveCount(0);
  if (projectName === "mobile") {
    await expect(page.getByTestId("play-install-banner")).toBeVisible();
    await expect(page.getByTestId("play-banner-link")).toBeVisible();
    await expect(page.getByTestId("play-banner-link")).toHaveAttribute("href", LISTING);
    await expect(page.getByTestId("play-header-link")).toBeHidden();
  } else {
    await expect(page.getByTestId("play-header-link")).toBeVisible();
    await expect(page.getByTestId("play-header-link")).toHaveAttribute("href", LISTING);
    await expect(page.getByTestId("play-install-banner")).toBeHidden();
  }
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
  await expect(page.getByTestId("iphone-home-note")).toHaveText(
    "If you use an iPhone, you can add Dose Care to your Home Screen.",
  );
});

test("signed-in Profile keeps a Play Store entry", async ({ page }, testInfo) => {
  await signInAs(page, "user", "/en/profile");
  await expect(page.getByTestId("profile-app")).toBeVisible();
  const link = page.getByTestId("profile-play-store-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", LISTING);
  await expectSignedInPlay(page, testInfo.project.name);
});

test("signed-in Play stays visible on every width, reload, and a new session", async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  await signInAs(page, "user", "/en");
  await expectSignedInPlay(page, testInfo.project.name);
  await finishOnboarding(page);
  await page.goto("/en");
  await expect(page.getByTestId("profile-app")).toHaveCount(0);
  await expectSignedInPlay(page, testInfo.project.name);
  await page.reload();
  await expectSignedInPlay(page, testInfo.project.name);

  const nextSession = await browser.newContext({
    baseURL,
    viewport: page.viewportSize() ?? undefined,
  });
  const nextPage = await nextSession.newPage();
  await signInAs(nextPage, "user", "/en");
  await finishOnboarding(nextPage);
  await nextPage.goto("/en");
  await expectSignedInPlay(nextPage, testInfo.project.name);
  await nextSession.close();
});
