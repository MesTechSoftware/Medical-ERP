import { test, expect } from "@playwright/test";
import { CARI_ACIK, CARI_KAPALI_NOTU, sorgu, stoksuzSiparis } from "../helpers";

test.skip(!CARI_ACIK, CARI_KAPALI_NOTU);

/** A-7-2 · X-11-2 — cari detayında elle vade farkı ve ters kaydı. */
test("yönetici vade farkı ekler, hareketlerde görünür; ters kayıtla çevrilir (A-7-2, X-11-2)", async ({ page }) => {
  const s = await stoksuzSiparis();
  await page.goto(`/doctors/${s.doktorId}`);
  await page.getByText("Vade farkı ekle").click();
  await page.getByLabel(/Tutar/).fill("150");
  await page.getByLabel("Vade", { exact: true }).fill("2026-12-31");
  await page.getByLabel("Gerekçe", { exact: true }).fill("Gecikme");
  await page.getByRole("button", { name: "Kaydet" }).last().click();
  await expect(page.getByText("Vade farkı kaydedildi.")).toBeVisible();

  const satir = page.locator("tr", { hasText: "Vade farkı" }).filter({ hasText: "VDF-" });
  await expect(satir).toBeVisible();
  await satir.getByText("Ters kayıt").click();
  await satir.getByLabel("Ters kayıt gerekçesi").fill("Yanlış tutar");
  await satir.getByRole("button", { name: "Çevir" }).click();
  await expect(page.getByText("(çevrildi)")).toBeVisible();

  const hareketler = await sorgu<{ type: string; direction: string }>(
    `SELECT type::text, direction::text FROM "LedgerEntry" WHERE "doctorId" = $1 ORDER BY "createdAt"`,
    [s.doktorId]
  );
  expect(hareketler).toEqual([
    { type: "VADE_FARKI", direction: "BORC" },
    { type: "TERS_KAYIT", direction: "ALACAK" },
  ]);
});

test("500 karakteri aşan gerekçe sunucuda reddedilir; vade farkı yazılmaz (A-7-2, X-18)", async ({ page }) => {
  const s = await stoksuzSiparis();
  await page.goto(`/doctors/${s.doktorId}`);
  await page.getByText("Vade farkı ekle").click();
  await page.getByLabel(/Tutar/).fill("150");
  await page.getByLabel("Vade", { exact: true }).fill("2026-12-31");
  const gerekce = page.getByLabel("Gerekçe", { exact: true });
  // Tarayıcı sınırı (maxLength) atlatılır: denetlenen sunucudur.
  await gerekce.evaluate((e) => e.removeAttribute("maxlength"));
  await gerekce.fill("x".repeat(501));
  await page.getByRole("button", { name: "Kaydet" }).last().click();
  await expect(page.getByText(/Gerekçe en çok 500 karakter/)).toBeVisible();
  const hareketler = await sorgu<{ type: string }>(`SELECT type::text FROM "LedgerEntry" WHERE "doctorId" = $1 AND type = 'VADE_FARKI'`, [s.doktorId]);
  expect(hareketler).toEqual([]);
});
