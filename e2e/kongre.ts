import { expect, type Page } from "@playwright/test";

/** Kongre e2e'lerinin ortak adımları (yönetici ve operasyon spec'leri) — KARARLAR §5.24, §5.25. */

// İstanbul günü: seed ve kongre yılı İstanbul takviminden okunur (UTC 00–03 arası bir gün geride kalırdı).
const bugun = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

export async function etkinlikAc(page: Page, ad: string, o: { kontenjan?: number; gun?: string } = {}) {
  await page.goto("/congress/new");
  await page.getByLabel("Ad", { exact: true }).fill(ad);
  await page.getByLabel("Başlangıç").fill(o.gun ?? bugun());
  await page.getByLabel("Bitiş").fill(o.gun ?? bugun());
  await page.getByLabel("Yer").fill("Ankara");
  await page.getByLabel("Yurt içi / dışı").selectOption("0");
  if (o.kontenjan !== undefined) await page.getByLabel("Kontenjan (isteğe bağlı)").fill(String(o.kontenjan));
  await page.getByRole("button", { name: "Kongre Oluştur" }).click();
  await expect(page.getByRole("heading", { name: ad })).toBeVisible();
}

/** Tek adımlı seçici (K-6-11): doktoru adıyla seçer — "Seç" düğmesi yoktur; doktor özet kutusu görünene dek bekler. */
export async function doktorSec(page: Page, ad: string) {
  const kutu = page.getByRole("combobox", { name: "Doktor", exact: true });
  await kutu.click();
  await kutu.fill(ad);
  await page.getByRole("listbox", { name: "Doktor" }).getByRole("option").filter({ hasText: ad }).first().click();
  await expect(page).toHaveURL(/[?&]doktor=/);
  await expect(page.locator("[data-destek-kutusu]")).toContainText(ad);
}

export async function katilimFormuDoldur(page: Page) {
  await page.getByLabel(/Kayıt ücreti/).fill("1500");
  await page.getByLabel(/Konaklama/).fill("2000,50");
  await page.getByLabel("Gerekçe", { exact: true }).fill("Bildiri sunumu");
}
