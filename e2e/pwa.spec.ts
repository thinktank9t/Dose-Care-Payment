import { expect, test } from "@playwright/test";
import { resetBackend, signInAs, signOut } from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetBackend(page);
  await signOut(page);
});

test("web app manifest is installable", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBeTruthy();
  const manifest = (await res.json()) as {
    name?: string;
    display?: string;
    start_url?: string;
    icons?: { sizes?: string; src?: string }[];
  };
  expect(manifest.name).toBe("Dose Care");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");
  const sizes = (manifest.icons ?? []).map((icon) => icon.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
});

test("signed-in Profile offers home-screen install and keeps the Play badge", async ({ page }, testInfo) => {
  await signInAs(page, "user", "/en/profile");
  await expect(page.getByTestId("pwa-install")).toBeVisible();
  await expect(page.getByTestId("profile-play-store-link")).toBeVisible();
  if (testInfo.project.name === "mobile") {
    await expect(page.getByTestId("play-banner-link")).toBeVisible();
  } else {
    await expect(page.getByTestId("play-header-link")).toBeVisible();
  }
});
