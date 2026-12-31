import { test, expect } from "@playwright/test";
import { CARI_ACIK, sorgu } from "../helpers";

/** X-11-3 · X-11-4 — cari takibi kapalı teslim edilir (KARARLAR §5.26): üç rolde de ekranlarda izi yoktur. */
test.skip(CARI_ACIK, "cari takibi açık");

const IZ = /tahsilat|bakiye|kredi limiti|limit aşıldı|vadesi geçmiş|vade farkı|cari hareket|\brisk/i;

for (const rol of ["admin", "operasyon", "seller"]) {
  test.describe(rol, () => {
    test.use({ storageState: `playwright/.auth/${rol}.json` });

    test("menüdeki hiçbir sayfada cari takibi izi yok", async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto("/");
      const menu = page.getByRole("navigation", { name: "Ana menü" }).getByRole("link");
      await expect(menu.first()).toBeVisible();
      const yollar = await menu.evaluateAll((a) => a.map((e) => e.getAttribute("href")!));
      expect(yollar.length).toBeGreaterThan(2);
      // Denetim kaydı geçmişi olduğu gibi gösterir.
      for (const yol of yollar.filter((y) => y !== "/audit-logs")) {
        await page.goto(yol);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        expect(await page.locator("body").innerText(), yol).not.toMatch(IZ);
      }
    });
  });
}

test("cari detayı, düzenleme ve sipariş formunda iz yok; vade günü durur", async ({ page }) => {
  const [d] = await sorgu<{ id: string }>(`SELECT "doctorId" AS id FROM "LedgerEntry" l JOIN "Doctor" d ON d.id = l."doctorId" WHERE d."accountClass" = 'DOKTOR' LIMIT 1`);
  for (const yol of [`/doctors/${d.id}`, `/doctors/${d.id}/edit`, `/doctors?detay=${d.id}`, "/doctors/new", "/orders/new", "/imports/new"]) {
    await page.goto(yol);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await page.locator("body").innerText(), yol).not.toMatch(IZ);
  }
  await page.goto(`/doctors/${d.id}/edit`);
  await expect(page.getByLabel(/vade/i).first()).toBeVisible();
});

test("tahsilat adresleri bulunamadı döner", async ({ page }) => {
  for (const yol of ["/collections", "/collections/new"]) {
    await page.goto(yol);
    await expect(page.getByRole("heading", { name: /bulunamadı/i })).toBeVisible();
  }
});
