import { test, expect } from "@playwright/test";

/** Satıcı Bayiler'i görmez: menüde yok, adres kendi ana sayfasına gider (KARARLAR §5.25 (b), X-8-10). */

test("satıcı menüsünde Bayiler yok; /dealers kendi ana sayfasına yönlendirir", async ({ page }) => {
  await page.goto("/my-orders");
  await expect(page.getByRole("link", { name: "Bayiler" })).toHaveCount(0);
  await page.goto("/dealers");
  await expect(page).toHaveURL(/\/my-orders/);
  await expect(page.getByRole("heading", { level: 1, name: "Bayiler" })).toHaveCount(0);
});
