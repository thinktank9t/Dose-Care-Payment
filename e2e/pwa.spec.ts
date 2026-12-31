import { devices, expect, test } from "@playwright/test";
import { resetBackend, signInAs, signOut } from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetBackend(page);
  await signOut(page);
});

test("web app manifest prefers the Play Store app", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBeTruthy();
  const manifest = (await res.json()) as {
    name?: string;
    display?: string;
    start_url?: string;
    prefer_related_applications?: boolean;
    related_applications?: { platform?: string; id?: string }[];
    icons?: { sizes?: string; src?: string }[];
  };
  expect(manifest.name).toBe("Dose Care");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");
  expect(manifest.prefer_related_applications).toBe(true);
  expect(manifest.related_applications?.[0]).toMatchObject({
    platform: "play",
    id: "com.thinktank.dosecare",
  });
  const sizes = (manifest.icons ?? []).map((icon) => icon.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
});

test("signed-in Profile keeps Play and tells non-iPhone users about Home Screen", async ({ page }, testInfo) => {
  await signInAs(page, "user", "/en/profile");
  await expect(page.getByTestId("profile-play-store-link")).toBeVisible();
  await expect(page.getByTestId("pwa-install")).toBeVisible();
  await expect(page.getByTestId("iphone-home-note")).toHaveText(
    "If you use an iPhone, you can add Dose Care to your Home Screen.",
  );
  await expect(page.getByText("Tap Add to Home Screen.")).toHaveCount(0);
  if (testInfo.project.name === "mobile") {
    await expect(page.getByTestId("play-banner-link")).toBeVisible();
  } else {
    await expect(page.getByTestId("play-header-link")).toBeVisible();
  }
});

test("iPhone landing shows Home Screen steps under the Play QR", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ ...devices["iPhone 13"], baseURL });
  const page = await context.newPage();
  await page.goto("/en/premium");
  const path = page.getByTestId("iphone-home-path");
  await expect(path).toBeVisible();
  await expect(path).toContainText("Open this page in Safari, then:");
  await expect(path).toContainText("Tap Add to Home Screen.");
  const qr = page.getByRole("img", { name: /QR code for the Dose Care listing/i });
  await expect(qr).toBeVisible();
  const qrBox = await qr.boundingBox();
  const pathBox = await path.boundingBox();
  expect(qrBox && pathBox && qrBox.y < pathBox.y).toBeTruthy();
  await context.close();
});

test("iPhone Profile shows Add to Home Screen copy", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ ...devices["iPhone 13"], baseURL });
  const page = await context.newPage();
  await resetBackend(page);
  await signOut(page);
  await signInAs(page, "user", "/en/profile");
  const card = page.getByTestId("pwa-install");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Open this page in Safari, then:");
  await expect(card).toContainText("Tap Share. On some iPhones, tap ••• first.");
  await expect(card).toContainText("Tap Add to Home Screen.");
  await expect(card).toContainText("Tap Add.");
  await expect(page.getByTestId("profile-play-store-link")).toBeVisible();
  await context.close();
});
