import { test, expect } from "@playwright/test";
import { aramaliSec, SEED_SELLER_NAME, sevkKartiAc, sorgu, stoksuzSiparis } from "../helpers";

/** A-10-4, A-10-7, A-10-8 — en düşük satış fiyatı: yönetici girer, satıcı altına satar, yönetici onaylar, sipariş sevk edilir. */

test("en düşük fiyatın altındaki satış onaya düşer; satıcı tutarı görmez; onaydan sonra sevk edilir", async ({ page, browser }) => {
  const s = await stoksuzSiparis({ stoklu: true });
  // Yardımcının açtığı sipariş bu akışta kullanılmaz; doktor satıcının portföyüne alınır.
  await sorgu(`UPDATE "Order" SET status = 'IPTAL' WHERE id = $1`, [s.siparisId]);
  await sorgu(`UPDATE "Doctor" SET "ownerSellerId" = (SELECT id FROM "User" WHERE name = $2) WHERE id = $1`, [s.doktorId, SEED_SELLER_NAME]);

  const [liste] = await sorgu<{ id: string }>(`SELECT id FROM "PriceList" WHERE code = 'VARSAYILAN'`);
  await page.goto(`/price-lists/${liste.id}`);
  await page.getByLabel("Ürün").selectOption(s.urunId);
  await page.getByLabel(/^Liste fiyatı/).fill("100");
  await page.getByLabel(/^En düşük satış fiyatı/).fill("83.25");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByText("Satır kaydedildi.")).toBeVisible();
  await expect(page.locator("tr[data-satir-id]").filter({ hasText: s.urunAdi })).toContainText("83,25");

  const satici = await browser.newContext({ storageState: "playwright/.auth/seller.json" });
  try {
    const sp = await satici.newPage();
    await sp.goto("/my-orders/new");
    await aramaliSec(sp, "Doktor", s.doktorAdi);
    await aramaliSec(sp, "Ürün", s.urunAdi);
    const fiyat = sp.getByLabel(/^Birim/);
    await expect(fiyat).toHaveAttribute("placeholder", /^100/);
    await fiyat.fill("70");
    await sp.getByRole("button", { name: "Siparişi Oluştur" }).click();
    const diyalog = sp.getByRole("dialog");
    await expect(diyalog).toContainText(`en düşük satış fiyatının altında (${s.urunAdi})`);
    expect(await sp.content()).not.toMatch(/83[.,]25/);
    await diyalog.getByLabel("Gerekçe").fill("Rakip teklifi");
    await diyalog.getByRole("button", { name: "Gerekçeyle devam et" }).click();
    await expect(sp).toHaveURL(/\/my-orders(\?bilgi=.*)?$/);
  } finally {
    await satici.close();
  }

  const [o] = await sorgu<{ id: string; blokId: string; documentNo: string }>(
    `SELECT o.id, b.id AS "blokId", o."documentNo" FROM "Order" o JOIN "ApprovalBlock" b ON b."documentId" = o.id
     WHERE o."doctorId" = $1 AND b."ruleCode" = 'TABAN_FIYAT' AND b.decision IS NULL`,
    [s.doktorId]
  );
  await page.goto(`/approvals?detay=${o.blokId}`);
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("En düşük fiyatın altındaki satırlar");
  await expect(panel).toContainText("70,00");
  await expect(panel).toContainText("83,25");
  await panel.getByLabel("Karar notu").fill("Uygun");
  await panel.getByRole("button", { name: "Onayla" }).click();
  await expect(panel.getByLabel("Karar notu")).toHaveCount(0);

  await page.goto(`/orders/${o.id}`);
  await page.getByRole("button", { name: "Hazırlığa Al" }).click();
  await expect(page.getByRole("button", { name: "Hazırlığa Al" })).toHaveCount(0);
  const kart = await sevkKartiAc(page, s.doktorAdi);
  await kart.getByRole("button", { name: "Kargola" }).click();
  await expect
    .poll(async () => (await sorgu(`SELECT 1 FROM "Shipment" s JOIN "Order" o ON o.id = s."orderId" WHERE o."documentNo" = $1`, [o.documentNo])).length)
    .toBe(1);
});
