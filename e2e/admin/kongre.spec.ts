import { test, expect } from "@playwright/test";
import { doktorSec, etkinlikAc, katilimFormuDoldur } from "../kongre";

/**
 * Kongreler — ticari/operasyonel kongre yönetimi (KARARLAR §5.24, §5.25; K-6-2, K-6-4, K-6-5, K-6-6, K-6-9, K-6-13).
 * Demo seed'inde Selin Aksoy bu yıl iki kongreye katılmıştır; üçüncüsü artık sınır uyarısı vermez. Kongre adı her
 * koşuda benzersizdir.
 */

test("liste: ad 'Kongreler'; bildirim sütunu ve süzgeci yok; doktor bazlı sekmede ciro ve bakiye yok (K-6-6, K-6-9, K-6-13)", async ({ page }) => {
  await page.goto("/congress?bildirim=eksik");
  await expect(page).toHaveTitle(/Kongreler/);
  await expect(page.getByRole("heading", { level: 1, name: "Kongreler" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Yeni Kongre" })).toBeVisible();
  const tablo = page.getByRole("table", { name: "Kongreler" });
  // Eski `?bildirim=eksik` adresi yok sayılır: bildirimi boş seed kongresi de listede.
  await expect(tablo.getByRole("row", { name: /Bölgesel Estetik Uygulamalar Toplantısı/ })).toBeVisible();
  await expect(tablo.getByRole("row", { name: /Ulusal Dermatoloji Kongresi/ })).toBeVisible();
  await expect(tablo.getByRole("columnheader", { name: "Bildirim" })).toHaveCount(0);
  await expect(page.getByText(/Bildirim/)).toHaveCount(0);
  await expect(page.getByLabel("Bildirimi eksik")).toHaveCount(0);
  await expect(page.getByText(/Bilimsel|Etkinlik/)).toHaveCount(0);

  await page.getByRole("navigation", { name: "Hızlı süzgeçler" }).getByRole("link", { name: "Doktor bazlı" }).click();
  await expect(page).toHaveURL(/gorunum=doktor/);
  const doktorlar = page.getByRole("table", { name: "Doktor bazlı katılım" });
  await expect(doktorlar.getByRole("row", { name: /Kaan Öz/ })).toBeVisible();
  await expect(doktorlar).not.toContainText(/ciro|bakiye|Sınır aşıldı/i);
});

test("kongre aç → katılımcı ekle: 3. katılımda uyarı yok, beyan ve 4 destek metni yok (K-6-2, K-6-4, K-6-6)", async ({ page }) => {
  const ad = `E2E Kongre ${Date.now()}`;
  await etkinlikAc(page, ad);
  await expect(page).toHaveTitle(/Kongre/);
  await expect(page.getByRole("main").getByRole("link", { name: "Kongreler" })).toHaveAttribute("href", "/congress");
  await expect(page.getByText(/4 destek|tüm firmalardan/)).toHaveCount(0);
  await expect(page.getByText(/Bildirim/)).toHaveCount(0);
  await doktorSec(page, "Selin Aksoy");
  const kutu = page.locator("[data-destek-kutusu]");
  await expect(kutu).toContainText(/yılında \d+ kongre katılımı \(yurt dışı \d+\)/);
  await expect(kutu).not.toContainText(/sınır|Yönetmelik/i);
  await expect(kutu).not.toContainText("₺");
  await expect(page.getByLabel(/uzmanlık veya görev alanıyla ilgilidir/)).toHaveCount(0);

  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Onay gerekiyor" })).toHaveCount(0);
  const satir = page.getByRole("table", { name: "Katılımcılar" }).getByRole("row", { name: /Selin Aksoy/ });
  await expect(satir).toContainText("₺3.500,50");
  await expect(satir).not.toContainText("gerekçesi:");
});

test("dolu kontenjan: yönetici gerekçeyle kaydeder (K-6-4)", async ({ page }) => {
  const ad = `E2E Kontenjan ${Date.now()}`;
  await etkinlikAc(page, ad, { kontenjan: 1 });
  await doktorSec(page, "Burak Şahin");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();

  await doktorSec(page, "Elif Yıldız");
  await expect(page.locator("[data-destek-kutusu]")).toContainText("Kontenjan dolu. Kayıt aşım gerekçesiyle yapılabilir.");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  const diyalog = page.getByRole("dialog", { name: "Onay gerekiyor" });
  await expect(diyalog).toContainText("Kongrenin kontenjanı (1) dolu.");
  await diyalog.getByLabel("Gerekçe").fill("Davetli konuşmacı");
  await diyalog.getByRole("button", { name: "Gerekçeyle devam et" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();
  // Uyarılı başarı da kayıttır: doktor artık kayıtlıdır, form çizilmez — ikinci tıklama aynı doktoru yeniden göndermez.
  await expect(page.locator("#katilim-gerekce")).toHaveCount(0);
  const satir = page.getByRole("table", { name: "Katılımcılar" }).getByRole("row", { name: /Elif Yıldız/ });
  await expect(satir).toContainText("Aşım gerekçesi: Davetli konuşmacı");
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
  // İptal sonrası form yeniden çizilir; önceki kaydın başarı sonucu kalmaz.
  await expect(page.getByRole("button", { name: "Katılımcıyı Kaydet" })).toBeVisible();
  await expect(page.getByText("Katılımcı eklendi.")).toHaveCount(0);
});

test("kongre düzenlenir: kaydedilen Yurt dışı seçimi formda kalır; bildirim alanı yok", async ({ page }) => {
  const ad = `E2E Düzenle ${Date.now()}`;
  await etkinlikAc(page, ad);
  await page.getByText("Düzenle", { exact: true }).click();
  await expect(page.getByLabel(/Bildirim/)).toHaveCount(0);
  const yer = page.getByLabel("Yurt içi / dışı");
  await yer.selectOption("1");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByText("Kongre güncellendi.")).toBeVisible();
  await expect(yer).toHaveValue("1");
});

/** K-6-11 — seçici kayıtlı doktoru listelemez; seçim tek adımdır; adresle açılan kayıtlı doktorda form yoktur. */
test("tek adımlı seçici: 'Seç' yok; kayıtlı doktor seçicide yok; ?doktor=<kayıtlı> 'zaten kayıtlı' der, form çizilmez (K-6-11)", async ({ page }) => {
  const ad = `E2E Seçici ${Date.now()}`;
  await etkinlikAc(page, ad);
  const adres = page.url();
  await expect(page.getByRole("button", { name: "Seç", exact: true })).toHaveCount(0);
  await doktorSec(page, "Burak Şahin");
  const secilenAdres = page.url();
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();
  await expect(page.locator("#katilim-gerekce")).toHaveCount(0);

  // Seçicide artık yok.
  await page.goto(adres);
  const kutu = page.getByRole("combobox", { name: "Doktor", exact: true });
  await kutu.click();
  await kutu.fill("Burak Şahin");
  await expect(page.getByRole("option").filter({ hasText: "Burak Şahin" })).toHaveCount(0);

  // Adres elle açılırsa (ya da yenilenirse): bilgi var, özet kutusu ve form yok.
  await page.goto(secilenAdres);
  await expect(page.locator("[data-kayitli]")).toContainText("Bu doktor bu kongreye zaten kayıtlı");
  await expect(page.locator("[data-destek-kutusu]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Katılımcıyı Kaydet" })).toHaveCount(0);

  // Kayıtlı olmayan doktorun adresi doğrudan açılınca seçimle aynı ekran gelir.
  await page.goto(adres);
  await doktorSec(page, "Elif Yıldız");
  const elif = page.url();
  await page.goto(elif);
  await expect(page.locator("[data-destek-kutusu]")).toContainText("Elif Yıldız");
  await expect(page.getByRole("button", { name: "Katılımcıyı Kaydet" })).toBeVisible();
});

/** K-6-10 — durum saklanmaz: rozet, Durum süzgeci, varsayılan sıra; tamamlanmış kongreye kayıt engellenmez. */
test("durum: tamamlanmış kongrede bilgi notu ve kayıt; listede rozet, ?durum= süzgeci ve sıra (K-6-10)", async ({ page }) => {
  const zaman = Date.now();
  const gecmis = `E2E Geçmiş ${zaman}`;
  const bugunku = `E2E Bugün ${zaman}`;
  await etkinlikAc(page, bugunku);
  await expect(page.getByRole("heading", { level: 1 }).getByText("Devam ediyor")).toBeVisible();
  await expect(page.locator("[data-geriye-donuk]")).toHaveCount(0);

  await etkinlikAc(page, gecmis, { gun: "2020-01-10" });
  await expect(page.getByRole("heading", { level: 1 }).getByText("Tamamlandı")).toBeVisible();
  await expect(page.locator("[data-geriye-donuk]")).toHaveText("Bu kongre tamamlandı; geriye dönük kayıt giriyorsunuz.");
  await doktorSec(page, "Burak Şahin");
  await katilimFormuDoldur(page);
  await page.getByRole("button", { name: "Katılımcıyı Kaydet" }).click();
  await expect(page.getByText("Katılımcı eklendi.")).toBeVisible();

  const tablo = page.getByRole("table", { name: "Kongreler" });
  await page.goto("/congress?per=100");
  await expect(tablo.getByRole("row", { name: new RegExp(gecmis) })).toContainText("Tamamlandı");
  await expect(tablo.getByRole("row", { name: new RegExp(bugunku) })).toContainText("Devam ediyor");
  // Devam eden, tamamlanandan önce gelir.
  const adlar = await tablo.locator("tbody tr td:first-child").allInnerTexts();
  expect(adlar.indexOf(bugunku)).toBeLessThan(adlar.indexOf(gecmis));

  await page.goto("/congress?durum=tamamlandi&per=100");
  await expect(page.getByRole("list", { name: "Etkin süzgeçler" }).getByText("Durum: Tamamlandı")).toBeVisible();
  await expect(tablo.getByRole("row", { name: new RegExp(gecmis) })).toBeVisible();
  await expect(tablo.getByRole("row", { name: new RegExp(bugunku) })).toHaveCount(0);
  await page.goto("/congress?durum=gecersiz");
  await expect(page.getByRole("list", { name: "Etkin süzgeçler" })).toHaveCount(0);
});

/** K-6-12 — doktor bazlı görünüm: katılım ve toplam masraf; satır paneli açar, panel toplamı satıra eşittir. */
test("doktor bazlı: masraf sütunu, sıra masrafa göre; ad paneli açar, panel katılımları ve aynı toplamı gösterir (K-6-12)", async ({ page }) => {
  await page.goto("/congress?gorunum=doktor");
  const tablo = page.getByRole("table", { name: "Doktor bazlı katılım" });
  await expect(tablo.getByRole("columnheader", { name: /Toplam kongre masrafı/ })).toBeVisible();
  const satir = tablo.getByRole("row", { name: /Kaan Öz/ });
  await expect(satir).toContainText("yurt dışı 2");
  const satirToplami = (await satir.locator("td").last().innerText()).trim();
  expect(satirToplami).toMatch(/^₺[\d.]+,\d{2}$/);
  // Sıra masrafa göre azalan.
  const tutarlar = (await tablo.locator("tbody tr td:last-child").allInnerTexts()).map((t) => parseInt(t.replace(/[^\d]/g, ""), 10));
  expect([...tutarlar].sort((a, b) => b - a)).toEqual(tutarlar);

  await satir.getByRole("link", { name: /Kaan Öz/ }).click();
  await expect(page).toHaveURL(/gorunum=doktor.*detay=/);
  const panel = page.getByRole("dialog", { name: /Kaan Öz/ });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("link", { name: "Uluslararası Estetik Tıp Sempozyumu" })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Akdeniz Plastik Cerrahi Toplantısı" })).toBeVisible();
  await expect(panel.getByRole("region", { name: /özeti/ })).toContainText(satirToplami);
  await expect(panel).not.toContainText(/ciro|bakiye/i);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/detay=/);
});
