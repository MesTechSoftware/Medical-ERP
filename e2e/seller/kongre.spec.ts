import { test, expect } from "@playwright/test";

/** Satıcı kongreleri görmez: menüde yok, sayfa açılmaz (KARARLAR §5.24 (m), §5.25 (k), K-6-8). */

test("satıcı menüsünde Kongreler yok; /congress içerik göstermez", async ({ page }) => {
  await page.goto("/my-orders");
  await expect(page.getByRole("link", { name: "Kongreler" })).toHaveCount(0);
  await page.goto("/congress");
  // Yönetim kabuğunun layout'u satıcıyı kendi ana sayfasına gönderir (öbür yönetim ekranlarıyla aynı); sayfanın ve
  // action'ların kendi guard'ı (kongreOturumu) ayrıca bulunamadı döner.
  await expect(page).toHaveURL(/\/my-orders/);
  await expect(page.getByRole("heading", { name: "Kongreler" })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Kongreler" })).toHaveCount(0);
});
