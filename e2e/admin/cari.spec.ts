import { test, expect } from "@playwright/test";
import { sorgu } from "../helpers";

/** X-8-2 · A-13-1 · X-10-3 — yönetici bayi açar, fatura bilgisi doğrulanır, liste atanır. */
test("yönetici bayi açar; geçersiz VKN alan altında reddedilir; düzenlemede fiyat listesi atanır", async ({ page }) => {
  const ek = `${Date.now()}`.slice(-7);
  const ad = `E2E Bayi ${ek}`;
  await page.goto("/dealers/new");
  await expect(page.getByRole("heading", { level: 1, name: "Yeni Bayi" })).toBeVisible();
  // Sınıf rotadan gelir; formda seçim yoktur (X-8-15).
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByLabel("Ünvan / Ad").fill(ad);
  await page.getByLabel("Telefon", { exact: true }).fill(`0216${ek}`);
  await page.getByText("Fatura bilgileri").click();
  await page.getByLabel("VKN / TCKN").fill("1234567891");
  await page.getByRole("button", { name: "Cariyi Aç" }).click();
  await expect(page.getByText("VKN 10, TCKN 11 haneli olmalı ve kontrol hanesi tutmalıdır.")).toBeVisible();
  await expect(page.getByLabel("Ünvan / Ad")).toHaveValue(ad);

  await page.getByLabel("VKN / TCKN").fill("1234567890");
  await page.getByRole("button", { name: "Cariyi Aç" }).click();
  await expect(page.getByRole("heading", { level: 1, name: ad })).toBeVisible();
  // Kayıt bayi ekranına döner (X-8-14).
  await expect(page).toHaveURL(/\/dealers\/[^/]+$/);
  await expect(page.getByText("Bayi", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("1234567890")).toBeVisible();

  await page.getByRole("link", { name: "Düzenle" }).click();
  await page.getByLabel("Fiyat listesi (boş: varsayılan)").selectOption({ index: 1 });
  const liste = await page.getByLabel("Fiyat listesi (boş: varsayılan)").locator("option:checked").textContent();
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page).toHaveURL(/\/dealers\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name: ad })).toBeVisible();
  await expect(page.getByText(liste!.trim())).toBeVisible();
  const [{ accountClass }] = await sorgu<{ accountClass: string }>(`SELECT "accountClass" FROM "Doctor" WHERE "fullName" = $1`, [ad]);
  expect(accountClass).toBe("BAYI");
});

/** X-8-15 — /doctors/new cariyi DOKTOR açar; formda sınıf seçimi yok; kayıt doktor ekranına döner. */
test("yönetici /doctors/new'den doktor açar; sınıf rotadan gelir", async ({ page }) => {
  const ek = `${Date.now()}`.slice(-7);
  const ad = `E2E Doktor ${ek}`;
  await page.goto("/doctors");
  await page.getByRole("link", { name: "Yeni Doktor" }).click();
  await expect(page).toHaveURL(/\/doctors\/new$/);
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByLabel("Ad Soyad", { exact: true }).fill(ad);
  await page.getByLabel("Klinik", { exact: true }).fill("E2E Klinik");
  await page.getByLabel("Bölge", { exact: true }).fill("Marmara");
  await page.getByLabel("Cep telefonu (kişisel)").fill(`0532${ek}`);
  await page.getByRole("button", { name: "Cariyi Aç" }).click();
  await expect(page).toHaveURL(/\/doctors\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name: ad })).toBeVisible();
  const [{ accountClass }] = await sorgu<{ accountClass: string }>(`SELECT "accountClass" FROM "Doctor" WHERE "fullName" = $1`, [ad]);
  expect(accountClass).toBe("DOKTOR");
});
