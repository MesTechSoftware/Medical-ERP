import { test, expect } from "@playwright/test";
import { doktorSec, etkinlikAc, katilimFormuDoldur } from "../kongre";

/** Operasyon kongre kütüğünü kullanır; sınır aşımında kayıt yapamaz — yalnız yönetici gerekçeyle (KARARLAR §5.24 (j), K-6-4, K-6-8). */

test("menüde Bilimsel Toplantılar; 3. destekte kaydedemez, onay diyaloğu açılmaz", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "Bilimsel Toplantılar" }).first()).toBeVisible();
  const ad = `E2E Operasyon ${Date.now()}`;
  await etkinlikAc(page, ad);
  await doktorSec(page, "Selin Aksoy");
  await expect(page.locator("[data-destek-kutusu]")).toContainText("Bu kaydı yalnız yönetici gerekçeyle yapabilir.");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.locator("[data-kademe=\"SERT\"]")).toContainText("Bu kaydı yalnız yönetici gerekçeyle yapabilir.");
  await expect(page.getByRole("dialog", { name: "Onay gerekiyor" })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Katılımcılar" })).toContainText("Henüz katılımcı yok.");
});
