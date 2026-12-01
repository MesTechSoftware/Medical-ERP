import { expect, type Page } from "@playwright/test";

/** Kongre e2e'lerinin ortak adımları (yönetici ve operasyon spec'leri) — KARARLAR §5.24. */

// İstanbul günü: seed ve sınır denetimi etkinlik yılını İstanbul takviminden okur (UTC 00–03 arası bir gün geride kalırdı).
const bugun = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

export async function etkinlikAc(page: Page, ad: string) {
  await page.goto("/congress/new");
  await page.getByLabel("Ad", { exact: true }).fill(ad);
  await page.getByLabel("Başlangıç").fill(bugun());
  await page.getByLabel("Bitiş").fill(bugun());
  await page.getByLabel("Yer").fill("Ankara");
  await page.getByLabel("Yurt içi / dışı").selectOption("0");
  await page.getByRole("button", { name: "Etkinlik Oluştur" }).click();
  await expect(page.getByRole("heading", { name: ad })).toBeVisible();
}

/** Katılımcı seçicisinde doktoru adıyla seçer; destek kutusu görünene dek bekler. */
export async function doktorSec(page: Page, ad: string) {
  const secici = page.locator("#katilimci-doktor");
  const deger = await secici.locator("option", { hasText: ad }).getAttribute("value");
  await secici.selectOption(deger!);
  await page.getByRole("button", { name: "Seç" }).click();
  await expect(page.locator("[data-destek-kutusu]")).toContainText(ad);
}

export async function katilimFormuDoldur(page: Page) {
  await page.getByLabel(/Kayıt ücreti/).fill("1500");
  await page.getByLabel(/Konaklama/).fill("2000,50");
  await page.getByLabel("Gerekçe", { exact: true }).fill("Bildiri sunumu");
  await page.getByLabel(/uzmanlık veya görev alanıyla ilgilidir/).check();
}
