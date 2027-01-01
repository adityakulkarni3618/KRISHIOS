import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
];

for (const vp of VIEWPORTS) {
  test(`no horizontal overflow and proper border-box fit on ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const metrics = await page.evaluate(() => {
      const root = document.documentElement;
      const navbar = document.querySelector(".dribbble-navbar") as HTMLElement | null;
      return {
        scrollWidth: root.scrollWidth,
        clientWidth: root.clientWidth,
        navbarRight: navbar ? navbar.getBoundingClientRect().right : 0,
      };
    });

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
    expect(metrics.navbarRight).toBeLessThanOrEqual(vp.width + 1);
  });
}

test("hardcoded JSON language switch updates UI strings cleanly across EN, MR, and HI", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.locator("#agritech-console")).toContainText("Active District:");

  await page.getByRole("button", { name: "MR", exact: true }).click();
  await expect(page.locator("body")).toContainText("कृषी");

  await page.getByRole("button", { name: "HI", exact: true }).click();
  await expect(page.locator("body")).toContainText("कृषि");
});

test("offline farm creation queues action and modal fits 360px mobile width", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "EN", exact: true }).click();

  await context.setOffline(true);

  await page.getByRole("button", { name: /My Farms & Soil/i }).first().click();
  await page.getByRole("button", { name: /\+ Add New Farm Plot/i }).click();

  const modal = page.locator(".modal-surface");
  await expect(modal).toBeVisible();
  const box = await modal.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.width ?? 0)).toBeLessThanOrEqual(360);

  await page.getByPlaceholder("e.g. Gat No. 142 - Malegaon Farm").fill("Mobile Field Plot");
  await page.getByRole("button", { name: "Save Farm" }).click();

  await expect(page.locator("#agritech-console")).toContainText("Pending Sync: 1");

  const queueLen = await page.evaluate(() => {
    const raw = localStorage.getItem("krishios_offline_queue_v1");
    return raw ? JSON.parse(raw).length : 0;
  });
  expect(queueLen).toBe(1);

  await context.setOffline(false);
});
