import { test, expect } from "@playwright/test";
import { doktorSec, etkinlikAc, katilimFormuDoldur } from "../kongre";

/**
 * Bilimsel toplantılar — K-6 kütüğü, ilk sürüm (KARARLAR §5.24; K-6-4, K-6-6, K-6-8, K-6-9). Demo seed'inde Selin Aksoy
 * bu yıl iki destek almıştır; yeni etkinlikte üçüncüsü yıllık sınırı aşar. Etkinlik adı her koşuda benzersizdir.
 */

test("liste: bildirim rozetleri; doktor bazlı sekmede yalnız sayılar, tutar yok (K-6-6, K-6-9)", async ({ page }) => {
  await page.goto("/congress");
  const tablo = page.getByRole("table", { name: "Bilimsel toplantılar" });
  await expect(tablo.getByRole("row", { name: /Bölgesel Estetik Uygulamalar Toplantısı/ })).toContainText("Bildirim girilmedi");
  await expect(tablo.getByRole("row", { name: /Akdeniz Plastik Cerrahi Toplantısı/ })).toContainText("Bildirim 15 günden geç");
  await expect(tablo.getByRole("row", { name: /Ulusal Dermatoloji Kongresi/ })).not.toContainText("Bildirim");

  await page.getByRole("navigation", { name: "Hızlı süzgeçler" }).getByRole("link", { name: "Doktor bazlı" }).click();
  await expect(page).toHaveURL(/gorunum=doktor/);
  const doktorlar = page.getByRole("table", { name: "Doktor bazlı destek sayıları" });
  await expect(doktorlar.getByRole("row", { name: /Kaan Öz/ })).toBeVisible();
  await expect(doktorlar).not.toContainText("₺");
  await expect(doktorlar).not.toContainText(/ciro|bakiye/i);
});

test("etkinlik aç → katılımcı ekle → 3. destekte uyarı → yönetici gerekçeyle kaydeder (K-6-4)", async ({ page }) => {
  const ad = `E2E Kongre ${Date.now()}`;
  await etkinlikAc(page, ad);
  await expect(page.getByText(/tüm firmalardan toplam 4 destek/)).toBeVisible();
  await doktorSec(page, "Selin Aksoy");
  const kutu = page.locator("[data-destek-kutusu]");
  await expect(kutu).toContainText(/yılında firmanızdan \d+ destek/);
  await expect(kutu).toContainText("Yıllık sınıra ulaşıldı.");
  await expect(kutu).toContainText("Kayıt aşım gerekçesiyle yapılabilir.");
  // Seçicide ve kutuda ciro/bakiye yok.
  await expect(kutu).not.toContainText("₺");

  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  const diyalog = page.getByRole("dialog", { name: "Onay gerekiyor" });
  await expect(diyalog).toContainText("yıllık 2 sınırı aşılır");
  await diyalog.getByLabel("Gerekçe").fill("Davetli konuşmacı");
  await diyalog.getByRole("button", { name: "Gerekçeyle devam et" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();
  // Uyarılı başarı da kayıttır: form temizlenir, ikinci tıklama aynı doktoru yeniden göndermez.
  await expect(page.locator("#katilim-gerekce")).toHaveValue("");

  const satir = page.getByRole("table", { name: "Katılımcılar" }).getByRole("row", { name: /Selin Aksoy/ });
  await expect(satir).toContainText("Sınır aşımı gerekçesi: Davetli konuşmacı");
  await expect(satir).toContainText("₺3.500,50");
});

test("katılım gerekçeyle iptal edilir, satır silinmez (K-6-5)", async ({ page }) => {
  const ad = `E2E İptal ${Date.now()}`;
  await etkinlikAc(page, ad);
  await doktorSec(page, "Burak Şahin");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();
  const satir = page.getByRole("table", { name: "Katılımcılar" }).getByRole("row", { name: /Burak Şahin/ });
  await satir.getByText("İptal et", { exact: true }).click();
  await satir.getByLabel("İptal gerekçesi").fill("Katılamadı");
  await satir.getByRole("button", { name: "Katılımı iptal et" }).click();
  await expect(satir.getByText("İptal", { exact: true })).toBeVisible();
  await expect(satir).toContainText("Katılamadı");
});

test("etkinlik düzenlenir: kaydedilen Yurt dışı seçimi formda kalır (eski değere dönmez)", async ({ page }) => {
  const ad = `E2E Düzenle ${Date.now()}`;
  await etkinlikAc(page, ad);
  await page.getByText("Düzenle", { exact: true }).click();
  const yer = page.getByLabel("Yurt içi / dışı");
  await yer.selectOption("1");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByText("Etkinlik güncellendi.")).toBeVisible();
  await expect(yer).toHaveValue("1");
});
