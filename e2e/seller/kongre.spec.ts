import { test, expect } from "@playwright/test";

/** Satıcı kongre kütüğünü görmez: menüde yok, sayfa açılmaz (KARARLAR §5.24 (m), K-6-8). */

test("satıcı menüsünde Bilimsel Toplantılar yok; /congress içerik göstermez", async ({ page }) => {
  await page.goto("/my-orders");
  await expect(page.getByRole("link", { name: "Bilimsel Toplantılar" })).toHaveCount(0);
  await page.goto("/congress");
  // Yönetim kabuğunun layout'u satıcıyı kendi ana sayfasına gönderir (öbür yönetim ekranlarıyla aynı); sayfanın ve
  // action'ların kendi guard'ı (kongreOturumu) ayrıca bulunamadı döner.
  await expect(page).toHaveURL(/\/my-orders/);
  await expect(page.getByRole("heading", { name: "Bilimsel Toplantılar" })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Bilimsel toplantılar" })).toHaveCount(0);
});
