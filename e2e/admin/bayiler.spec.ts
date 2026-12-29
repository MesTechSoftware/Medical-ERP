import { test, expect, type Page } from "@playwright/test";
import { CARI_ACIK, sorgu } from "../helpers";

/**
 * Bayiler ayrı ekran (KARARLAR §5.25 (a)–(g)) — yönetici: menü, liste, sütunlar, KPI, süzgeç, bakiye metni ve
 * dashboard'un eksik fatura satırları (X-8-10, X-8-12, X-8-13, X-8-19).
 */

const sekmeler = (page: Page) => page.getByRole("navigation", { name: "Hızlı süzgeçler" });
const satir = (page: Page, ad: string) => page.getByRole("row").filter({ has: page.getByRole("link", { name: new RegExp(ad) }) });

/** `EKSIK_FATURA_BILGISI` (lib/cari.ts) — SQL karşılığı. */
const EKSIK = `("taxId" IS NULL OR "invoiceAddress" IS NULL OR "invoiceCity" IS NULL OR ("partyType" = 'TUZEL_KISI' AND "taxOffice" IS NULL))`;

test("menüde Katalog & Cari › Bayiler; liste yalnız BAYI (X-8-10, X-8-12)", async ({ page }) => {
  const bayiler = await sorgu<{ fullName: string }>(`SELECT "fullName" FROM "Doctor" WHERE "accountClass" = 'BAYI' ORDER BY "fullName"`);
  const [doktor] = await sorgu<{ fullName: string }>(`SELECT "fullName" FROM "Doctor" WHERE "accountClass" = 'DOKTOR' ORDER BY "fullName" LIMIT 1`);
  expect(bayiler.length).toBeGreaterThan(0);
  await page.goto("/dashboard");
  await page.getByRole("navigation", { name: "Ana menü" }).getByRole("group", { name: "Katalog & Cari" }).getByRole("link", { name: "Bayiler" }).click();
  await expect(page).toHaveURL(/\/dealers$/);
  await expect(page.getByRole("heading", { level: 1, name: "Bayiler" })).toBeVisible();
  await page.goto("/dealers?per=100");
  await expect(page.locator("a[data-kayit]")).toHaveCount(Math.min(bayiler.length, 100));
  for (const b of bayiler.slice(0, 3)) await expect(page.getByRole("link", { name: new RegExp(b.fullName) })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(doktor.fullName) })).toHaveCount(0);
});

test("sütunlar Ünvan · Şehir/Bölge · Telefon · Fiyat listesi · Sipariş · Son sipariş · Bakiye · Durum; satıcı ve devir kutusu yok", async ({ page }) => {
  await page.goto("/dealers");
  await expect(page.getByRole("columnheader")).toHaveText([
    "",
    "Ünvan",
    "Şehir / Bölge",
    "Telefon",
    "Fiyat Listesi",
    "Sipariş",
    "Son Sipariş",
    ...(CARI_ACIK ? ["Bakiye (KDV dahil)"] : []),
    "Durum",
  ]);
  await expect(page.getByRole("columnheader", { name: "Sorumlu Satıcı" })).toHaveCount(0);
  await expect(page.locator('input[name="doctorId"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Devret" })).toHaveCount(0);
});

test("fiyat listesi ve bayi bakiye metni satırda (X-8-12, X-8-13)", async ({ page }) => {
  const [b] = await sorgu<{ fullName: string; code: string }>(
    `SELECT d."fullName", p.code FROM "Doctor" d JOIN "PriceList" p ON p.id = d."priceListId"
      WHERE d."accountClass" = 'BAYI' ORDER BY d."fullName" LIMIT 1`
  );
  await page.goto("/dealers?per=100");
  if (b) await expect(satir(page, b.fullName).getByText(new RegExp(`^${b.code} — `))).toBeVisible();
  const ilk = page.locator("tbody tr").first();
  if (CARI_ACIK) await expect(ilk.getByText(/^(Bayi borçlu|Bayi alacaklı|Bakiye kapalı)$/)).toBeVisible();
  await expect(page.locator("tbody").getByText(/^Doktor (borçlu|alacaklı)/)).toHaveCount(0);
});

test("sekmeler Tümü · Eksik fatura bilgisi; KPI Toplam Bayi · Aktif · Eksik fatura bilgisi; süzgeçte sınıf ve satıcı yok", async ({ page }) => {
  const [say] = await sorgu<{ toplam: number; aktif: number; eksik: number }>(
    `SELECT count(*)::int AS toplam, count(*) FILTER (WHERE status = 'AKTIF')::int AS aktif,
            count(*) FILTER (WHERE ${EKSIK})::int AS eksik
       FROM "Doctor" WHERE "accountClass" = 'BAYI'`
  );
  await page.goto("/dealers");
  await expect(sekmeler(page).getByRole("link")).toHaveText([/^Tümü/, /^Eksik fatura bilgisi/]);
  const kpi = page.getByRole("region", { name: "Cari sayıları" });
  await expect(kpi.getByRole("link")).toHaveCount(3);
  await expect(kpi.getByRole("link", { name: /Toplam Bayi/ })).toContainText(String(say.toplam));
  await expect(kpi.getByRole("link", { name: /^Aktif/ })).toContainText(String(say.aktif));
  await expect(kpi.getByRole("link", { name: /Eksik fatura bilgisi/ })).toContainText(String(say.eksik));
  await expect(kpi.getByText("Sahipsiz")).toHaveCount(0);
  await expect(page.getByText("sahipsiz havuzda")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Yeni Bayi" })).toHaveAttribute("href", "/dealers/new");

  await page.getByText("Filtrele", { exact: true }).click();
  const form = page.getByRole("form", { name: "Cari süzgeci" });
  await expect(form.getByLabel("Hesap sınıfı")).toHaveCount(0);
  await expect(form.getByLabel("Sorumlu satıcı")).toHaveCount(0);

  await sekmeler(page).getByRole("link", { name: /^Eksik fatura bilgisi/ }).click();
  await expect(page).toHaveURL(/\/dealers\?fatura=eksik$/);
  await expect(page.locator("a[data-kayit]")).toHaveCount(Math.min(say.eksik, 25));
});

test("adresteki satıcı süzgeci Bayiler'de yok sayılır", async ({ page }) => {
  const [{ adet }] = await sorgu<{ adet: number }>(`SELECT count(*)::int AS adet FROM "Doctor" WHERE "accountClass" = 'BAYI'`);
  await page.goto("/dealers?satici=yok&per=100");
  await expect(page.locator("a[data-kayit]")).toHaveCount(Math.min(adet, 100));
  await expect(page.getByText(/^Filtrele · /)).toHaveCount(0);
});

test("dashboard: Bayiler kutusu aktif bayi sayar; eksik fatura uyarısı sınıf başına kendi ekranına (X-8-10, X-8-19)", async ({ page }) => {
  const [say] = await sorgu<{ aktif: number; dEksik: number; bEksik: number }>(
    `SELECT count(*) FILTER (WHERE "accountClass" = 'BAYI' AND status = 'AKTIF')::int AS aktif,
            count(*) FILTER (WHERE "accountClass" = 'DOKTOR' AND ${EKSIK})::int AS "dEksik",
            count(*) FILTER (WHERE "accountClass" = 'BAYI' AND ${EKSIK})::int AS "bEksik"
       FROM "Doctor"`
  );
  await page.goto("/dashboard");
  await expect(page.locator('[data-sayfa-seridi] a[href="/dealers"]')).toContainText(`${say.aktif} aktif bayi`);
  const dikkat = page.locator("#dikkat");
  const madde = (href: string) => dikkat.getByRole("listitem").filter({ has: page.locator(`a[href="${href}"]`) });
  for (const [href, adet, metin] of [
    ["/doctors?fatura=eksik", say.dEksik, "doktorun fatura bilgisi eksik"],
    ["/dealers?fatura=eksik", say.bEksik, "bayinin fatura bilgisi eksik"],
  ] as const) {
    if (adet > 0) {
      await expect(madde(href).getByText(String(adet), { exact: true })).toBeVisible();
      await expect(madde(href)).toContainText(metin);
    }
    else await expect(madde(href)).toHaveCount(0);
  }
  await expect(dikkat.getByText("carinin fatura bilgisi eksik")).toHaveCount(0);
});

/** X-8-14 — bayi paneli ve detayı: sahiplik izi yok, bağlantılar Bayiler'e; yanlış sınıfın adresi karşı ekrana gider. */

test("bayi paneli: Klinik, Sorumlu satıcı, Devir geçmişi yok; bağlantılar /dealers'a", async ({ page }) => {
  const [b] = await sorgu<{ id: string; fullName: string }>(`SELECT id, "fullName" FROM "Doctor" WHERE "accountClass" = 'BAYI' ORDER BY "fullName" LIMIT 1`);
  await page.goto("/dealers");
  await page.locator(`a[data-kayit="${b.id}"]`).click();
  const panel = page.getByRole("dialog", { name: new RegExp(b.fullName) });
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/dealers\\?detay=${b.id}$`));
  for (const bolum of ["Kimlik ve iletişim", "Son siparişler", ...(CARI_ACIK ? ["Cari özeti", "Son cari hareketler"] : [])]) {
    await expect(panel.getByRole("region", { name: bolum })).toBeVisible();
  }
  await expect(panel.getByRole("region", { name: "Devir geçmişi" })).toHaveCount(0);
  await expect(panel.getByText("Sorumlu satıcı")).toHaveCount(0);
  await expect(panel.getByText("Klinik", { exact: true })).toHaveCount(0);
  if (CARI_ACIK) await expect(panel.getByText(/^(Bayi borçlu|Bayi alacaklı|Bakiye kapalı)$/)).toBeVisible();
  await expect(panel.getByRole("link", { name: "Tam detaya git" })).toHaveAttribute("href", `/dealers/${b.id}`);
  await expect(panel.getByRole("link", { name: "Düzenle" })).toHaveAttribute("href", `/dealers/${b.id}/edit`);
});

test("bayi detayı: sorumlu satıcı yok, geri bağlantı Bayiler; yanlış sınıfın adresi karşı ekrana gider", async ({ page }) => {
  const [b] = await sorgu<{ id: string; fullName: string }>(`SELECT id, "fullName" FROM "Doctor" WHERE "accountClass" = 'BAYI' ORDER BY "fullName" LIMIT 1`);
  const [d] = await sorgu<{ id: string; fullName: string }>(`SELECT id, "fullName" FROM "Doctor" WHERE "accountClass" = 'DOKTOR' ORDER BY "fullName" LIMIT 1`);

  await page.goto(`/doctors/${b.id}`);
  await expect(page).toHaveURL(new RegExp(`/dealers/${b.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: b.fullName })).toBeVisible();
  await expect(page.getByText("Sorumlu satıcı")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bayi listesi" })).toHaveAttribute("href", "/dealers");
  await expect(page.getByRole("link", { name: "Düzenle" })).toHaveAttribute("href", `/dealers/${b.id}/edit`);

  await page.goto(`/doctors/${b.id}/edit`);
  await expect(page).toHaveURL(new RegExp(`/dealers/${b.id}/edit$`));
  await expect(page.getByRole("link", { name: "İptal" })).toHaveAttribute("href", `/dealers/${b.id}`);

  await page.goto(`/dealers/${d.id}`);
  await expect(page).toHaveURL(new RegExp(`/doctors/${d.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(d.fullName) })).toBeVisible();
  await page.goto(`/dealers/${d.id}/edit`);
  await expect(page).toHaveURL(new RegExp(`/doctors/${d.id}/edit$`));
});

/** X-8-16 — personelin sipariş formunda alan "Cari"; bayi seçeneği "Bayi" rozetiyle, metin öneki yok. */

test("yeni siparişte cari alanı 'Cari'; bayi seçeneği rozetli, [Bayi] öneki yok", async ({ page }) => {
  const [b] = await sorgu<{ fullName: string }>(`SELECT "fullName" FROM "Doctor" WHERE "accountClass" = 'BAYI' AND status = 'AKTIF' ORDER BY "fullName" LIMIT 1`);
  await page.goto("/orders/new");
  await expect(page.getByRole("combobox", { name: "Doktor", exact: true })).toHaveCount(0);
  const kutu = page.getByRole("combobox", { name: "Cari", exact: true });
  await kutu.click();
  await kutu.fill(b.fullName);
  const secenek = page.getByRole("option").filter({ hasText: b.fullName }).first();
  await expect(secenek.locator("span").first()).toHaveText(b.fullName);
  await expect(secenek.getByText("Bayi", { exact: true })).toBeVisible();
  await expect(page.getByRole("option").filter({ hasText: "[Bayi]" })).toHaveCount(0);
});
