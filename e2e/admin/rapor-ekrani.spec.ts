import { test, expect, type Page } from "@playwright/test";
import { CARI_ACIK, SEED_SELLER_NAME, sorgu } from "../helpers";

/** Ü-27 — Raporlar: doktor ciro sıralaması (X-1-2) — satıcıdan süzgeç, dönem değişince süzgeç korunur, sütun seçici. */

const siralama = (page: Page) => page.getByRole("table", { name: /ciro sıralaması$/ });
const satirlar = (page: Page) => siralama(page).locator("tbody tr:has(td a)");
const sekmeler = (page: Page) => page.getByRole("navigation", { name: "Hızlı süzgeçler" });

test("satıcı adı doktor listesini o satıcıyla süzer; sıra dönem sırasıdır (X-1-2)", async ({ page }) => {
  await page.goto("/reports?donem=tum");
  // Sayfa akışla gelir (iskelet önce): satır görünmeden sayılmaz.
  await expect(satirlar(page).first()).toBeVisible();
  const saticiTablosu = page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: "Hakediş (KDV hariç)" }) });
  await saticiTablosu.getByRole("link", { name: SEED_SELLER_NAME }).click();
  await expect(page).toHaveURL(/\/reports\?donem=tum&satici=/);
  await expect(page.getByRole("list", { name: "Etkin süzgeçler" }).getByText(`Satıcı: ${SEED_SELLER_NAME}`)).toBeVisible();
  await expect(satirlar(page).first()).toBeVisible();
  const n = await satirlar(page).count();
  for (let i = 0; i < n; i++) await expect(satirlar(page).nth(i).locator("td").nth(2)).toHaveText(SEED_SELLER_NAME);
  // Sıra numaraları artan ve dönem sırasından (süzülmüş listede 1'den yeniden başlamaz olabilir).
  const siralar = (await satirlar(page).locator("td:first-child").allInnerTexts()).map((t) => parseInt(t, 10));
  expect([...siralar].sort((a, b) => a - b)).toEqual(siralar);
});

test("dönem değişince ve tüm zamanlara geçince süzgeç korunur", async ({ page }) => {
  await page.goto("/reports?satici=sahipsiz&q=dr");
  await expect(page.getByRole("link", { name: "Tüm zamanlar" })).toHaveAttribute("href", /satici=sahipsiz&q=dr/);
  await page.locator("#donem").fill("2026-03");
  await page.getByRole("button", { name: "Göster" }).click();
  await expect(page).toHaveURL(/donem=2026-03/);
  await expect(page).toHaveURL(/satici=sahipsiz/);
  await expect(page).toHaveURL(/q=dr/);
});

test("bilinmeyen satıcı adresten düşer; sayfa dışı son sayfaya", async ({ page }) => {
  await page.goto("/reports?donem=tum&satici=cm0000000000000000000000x");
  await expect(page).toHaveURL(/\/reports\?donem=tum$/);
  await page.goto("/reports?donem=tum&page=999");
  await expect(page).not.toHaveURL(/page=999/);
});

test.describe("sütun seçici", () => {
  test.afterEach(async ({ context }) => {
    await context.clearCookies({ name: "rapor-sutunlar" });
  });

  test("Lidere göre sütunu gizlenir, yenilemede gizli kalır, varsayılana döner", async ({ page }) => {
    const baslik = () => siralama(page).getByRole("columnheader", { name: "Lidere göre" });
    await page.goto("/reports?donem=tum");
    await expect(baslik()).toBeVisible();
    await page.getByText("Sütunlar", { exact: true }).click();
    const menu = page.getByRole("form", { name: "Görünür sütunlar" });
    await menu.getByLabel("Lidere göre").uncheck();
    await menu.getByRole("button", { name: "Kaydet" }).click();
    await expect(baslik()).toHaveCount(0);
    await page.reload();
    await expect(baslik()).toHaveCount(0);
    await page.getByText("Sütunlar", { exact: true }).click();
    await page.getByRole("form", { name: "Görünür sütunlar" }).getByRole("button", { name: "Varsayılana dön" }).click();
    await expect(baslik()).toBeVisible();
  });
});

test("Bayiler süzgeci sıralamada yalnız bayileri, Sahipsiz yalnız doktorları listeler; ciro kırılımı görünür (X-8-5, X-8-8, X-8-9)", async ({ page }) => {
  const bayiler = (await sorgu<{ fullName: string }>(`SELECT "fullName" FROM "Doctor" WHERE "accountClass" = 'BAYI'`)).map((b) => b.fullName);
  const adlar = async () => {
    await expect(satirlar(page).first()).toBeVisible();
    return satirlar(page).locator("td:nth-child(2)").allInnerTexts();
  };

  await page.goto("/reports?donem=tum&sinif=BAYI");
  await expect(sekmeler(page).getByRole("link", { name: "Bayiler" })).toHaveAttribute("aria-current", "page");
  const bayiSatirlari = await adlar();
  for (const ad of bayiSatirlari) expect(bayiler, ad).toContain(ad.trim());
  // Sınıf içi sıra 1'den başlar.
  expect(parseInt(await satirlar(page).first().locator("td").first().innerText(), 10)).toBe(1);

  // Sahipsiz: demo'da sahipsiz doktor olmayabilir — liste boş da olabilir, ama hiçbir bayi listelenmez.
  await page.goto("/reports?donem=tum&satici=sahipsiz");
  await expect(page.getByRole("list", { name: "Etkin süzgeçler" }).getByText("Sahipsiz")).toBeVisible();
  await expect(siralama(page).locator("tbody tr").first()).toBeVisible();
  const tablo = await siralama(page).innerText();
  for (const b of bayiler) expect(tablo, b).not.toContain(b);

  await page.goto("/reports?donem=tum");
  await expect(page.getByRole("group", { name: "Dönem Cirosu" }).locator("[data-kirilim]")).toContainText(/Doktor ₺[\d.]+,\d{2}.*Bayi ₺[\d.]+,\d{2}/);
});

/** X-8-17 / X-8-18 — sınıf sekmeleri: başlık, gizlenen kartlar, sınıf kapsamlı KPI'lar (KARARLAR §5.25 (h)–(j)). */

/** "₺1.234,56" / "-₺12,00" → kuruş (tamsayı, işaretli). */
const kurus = (metin: string) => (/^[-−]/.test(metin) ? -1 : 1) * parseInt(metin.replace(/[^\d]/g, ""), 10);
/** Kartın değeri: etiketten sonraki ilk tutar. */
const kartTutari = async (page: Page, etiket: string) => {
  const metin = await page.getByRole("group", { name: etiket, exact: true }).innerText();
  return kurus(/[-−]?₺[\d.]+,\d{2}/.exec(metin)![0]);
};

test("sekmeler Tümü · Doktorlar · Bayiler; geçişte dönem korunur; başlık ve kartlar sekmeye göre", async ({ page }) => {
  await page.goto("/reports?donem=tum");
  await expect(sekmeler(page).getByRole("link")).toHaveText(["Tümü", "Doktorlar", "Bayiler"]);
  await expect(sekmeler(page).getByRole("link", { name: "Tümü" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Cari Ciro Sıralaması" })).toBeVisible();
  await expect(page.locator("[data-kirilim]")).toBeVisible();
  await page.getByText("Filtrele", { exact: true }).click();
  await expect(page.getByRole("form", { name: "Rapor süzgeci" }).getByLabel("Hesap sınıfı")).toHaveCount(0);

  await sekmeler(page).getByRole("link", { name: "Doktorlar" }).click();
  await expect(page).toHaveURL(/\/reports\?donem=tum&sinif=DOKTOR$/);
  await expect(page.getByRole("heading", { name: "Doktor Ciro Sıralaması" })).toBeVisible();
  await expect(page.locator("[data-kirilim]")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Dönem Hakedişi" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Satıcı Performansı" })).toBeVisible();

  await sekmeler(page).getByRole("link", { name: "Bayiler" }).click();
  await expect(page).toHaveURL(/\/reports\?donem=tum&sinif=BAYI$/);
  await expect(page.getByRole("heading", { name: "Bayi Ciro Sıralaması" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Dönem Hakedişi" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Satıcı Performansı" })).toHaveCount(0);
  await expect(page.locator("[data-kirilim]")).toHaveCount(0);
  await page.getByText("Filtrele", { exact: true }).click();
  await expect(page.getByRole("form", { name: "Rapor süzgeci" }).getByLabel("Satıcı (carinin sahibi)")).toBeDisabled();
});

/** Kart cari takibi kapalıyken yoktur. */
const tahsilatTutari = async (page: Page) => (CARI_ACIK ? kartTutari(page, "Dönem Tahsilatı") : 0);

test("Doktorlar ve Bayiler sekmesinin cirosu Tümü'nün kırılım parçasıdır; ciro, tahsilat ve iade toplamı Tümü'dür", async ({ page }) => {
  await page.goto("/reports?donem=tum");
  const kirilim = await page.locator("[data-kirilim]").innerText();
  const parca = (sinif: string) => kurus(new RegExp(`${sinif} ([-−]?₺[\\d.]+,\\d{2})`).exec(kirilim)![1]);
  const tum = { ciro: await kartTutari(page, "Dönem Cirosu"), tahsilat: await tahsilatTutari(page), iade: await kartTutari(page, "Dönem İadesi") };

  const sekme = async (sinif: string) => {
    await page.goto(`/reports?donem=tum&sinif=${sinif}`);
    return { ciro: await kartTutari(page, "Dönem Cirosu"), tahsilat: await tahsilatTutari(page), iade: await kartTutari(page, "Dönem İadesi") };
  };
  const doktor = await sekme("DOKTOR");
  const bayi = await sekme("BAYI");
  expect(doktor.ciro).toBe(parca("Doktor"));
  expect(bayi.ciro).toBe(parca("Bayi"));
  expect(doktor.ciro + bayi.ciro).toBe(tum.ciro);
  expect(doktor.tahsilat + bayi.tahsilat).toBe(tum.tahsilat);
  expect(doktor.iade + bayi.iade).toBe(tum.iade);
});
