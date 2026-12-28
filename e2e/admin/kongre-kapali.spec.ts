import { test, expect } from "@playwright/test";

/** Kongre modülü kapalı teslim edilir (K-6-1, KARARLAR §5.24 (g) revizyonu): menüde yok, adres bulunamadı. */

test("kongre modülü kapalıyken menüde yok ve /congress bulunamadı döner", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "Kongreler" })).toHaveCount(0);
  await expect(page.getByText("Pazarlama", { exact: true })).toHaveCount(0);

  await page.goto("/congress");
  await expect(page.getByRole("heading", { name: "Kongreler" })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Kongreler" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sayfa bulunamadı" })).toBeVisible();
});
