import { test, expect } from "@playwright/test";
import { doktorSec, etkinlikAc, katilimFormuDoldur } from "../kongre";

/**
 * Operasyon kongreleri kullanır; dolu kontenjanda kayıt yapamaz — yalnız yönetici gerekçeyle (KARARLAR §5.24 (j),
 * §5.25 (k), (l); K-6-4, K-6-8). Yıllık / yurt dışı sınır yoktur.
 */

test("menüde Pazarlama › Kongreler; 3. katılım kaydedilir, dolu kontenjanda kaydedemez, onay diyaloğu açılmaz", async ({ page }) => {
  await page.goto("/dashboard");
  const menu = page.getByRole("navigation", { name: "Ana menü" });
  await expect(menu.getByRole("group", { name: "Pazarlama" }).getByRole("link", { name: "Kongreler" })).toBeVisible();

  // Selin Aksoy'un bu yılki üçüncü katılımı engellenmez.
  await etkinlikAc(page, `E2E Operasyon ${Date.now()}`);
  await doktorSec(page, "Selin Aksoy");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();

  await etkinlikAc(page, `E2E Operasyon Kontenjan ${Date.now()}`, { kontenjan: 1 });
  await doktorSec(page, "Burak Şahin");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();
  await doktorSec(page, "Elif Yıldız");
  await expect(page.locator("[data-destek-kutusu]")).toContainText("Bu kaydı yalnız yönetici gerekçeyle yapabilir.");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.locator('[data-kademe="SERT"]')).toContainText("Kongrenin kontenjanı (1) dolu. Bu kaydı yalnız yönetici gerekçeyle yapabilir.");
  await expect(page.getByRole("dialog", { name: "Onay gerekiyor" })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Katılımcılar" }).getByRole("row", { name: /Elif Yıldız/ })).toHaveCount(0);
});
