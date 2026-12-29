import { test, expect } from "@playwright/test";
import { CARI_ACIK, SEED_SELLER_NAME, kpiIskeletiEslesir, kpiKartlariTasmaz, yumusakGezinmeIsareti } from "../helpers";

/**
 * X-1-1 · D-2 §(1): satıcı kendi prim/hakedişini ekranda görür; kısıt sorgudadır —
 * tabloda yalnız kendi satırı vardır. Yönetim raporu satıcıya kapalıdır.
 */

test("Raporum yalnız kendi satırını gösterir", async ({ page }) => {
  await page.goto("/my-report");
  await expect(page.getByRole("heading", { name: "Raporum" })).toBeVisible();
  // İlk tablo satıcı satırıdır; ikincisi doktor ciro sıralaması (Ü-33).
  const satirlar = page.locator("table").first().locator("tbody tr");
  await expect(satirlar).toHaveCount(1);
  await expect(satirlar.first()).toContainText(SEED_SELLER_NAME);
  await expect(page.getByText("Ayşe Demir")).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Hakediş (KDV hariç)", exact: true })).toBeVisible();
});

test("Raporum KPI'ları satıcı kapsamında: Cirom, Hakedişim ve Tahsilatım tablodaki kendi satırıyla aynı (ADR-010)", async ({ page }) => {
  await page.goto("/my-report");
  const kart = (ad: string) => page.getByRole("group", { name: ad, exact: true });
  await expect(kart("Cirom")).toContainText("KDV hariç");
  await expect(kart("Hakedişim")).toContainText("KDV hariç");
  if (CARI_ACIK) await expect(kart("Tahsilatım")).toContainText("KDV dahil");
  await expect(kart("Cirom")).toContainText("geçen ayın aynı günlerine göre");
  // KPI ve tablo ayrı yollardan okur (ciroOzeti / getSellerReports); kapsam aynıysa tutar aynıdır.
  const satir = page.locator("table").first().locator("tbody tr");
  await expect(satir).toHaveCount(1);
  const tutar = (metin: string) => metin.match(/₺[\d.]+,\d{2}/)?.[0];
  for (const [ad, sutun] of [["Cirom", 1], ["Hakedişim", 2], ...(CARI_ACIK ? [["Tahsilatım", 3] as const] : [])] as const) {
    expect(tutar(await kart(ad).innerText()), ad).toBe(tutar(await satir.locator("td").nth(sutun).innerText()));
  }
  await kpiKartlariTasmaz(page);
});

test("Raporum KPI iskeleti gerçek yerleşimle kart kart eşleşir", async ({ page }) => {
  await kpiIskeletiEslesir(page, "/my-report");
});

test("yönetim raporu satıcıya kapalıdır", async ({ page }) => {
  await page.goto("/reports");
  await expect(page).toHaveURL(/\/my-orders/);
});

/** Ü-33 — Raporum: İadem kartı, doktorlarıma göre cirom (X-1-3), süzgeç ve dönem birlikte, yeniden yüklemesiz. */

const siralama = (page: import("@playwright/test").Page) => page.getByRole("table", { name: "Doktorlarıma göre cirom" });

test("KPI kartları İadem dahil; doktor ciro sıralaması tüm zamanlarda satırlı ve sıra numaralı", async ({ page }) => {
  await page.goto("/my-report?donem=tum");
  await expect(page.locator("[data-kpi-satiri] [role=group]")).toHaveCount(CARI_ACIK ? 4 : 3);
  await expect(page.getByRole("group", { name: "İadem", exact: true })).toContainText("KDV hariç");
  const satirlar = siralama(page).locator("tbody tr");
  await expect(satirlar.first()).toBeVisible();
  await expect(satirlar.first().locator("td").first()).toHaveText("1");
});

test("arama istemci tarafında süzer, dönem değişince korunur; adresteki satıcı düşer", async ({ page }) => {
  await page.goto("/my-report?donem=tum");
  const ilkAd = (await siralama(page).locator("tbody tr").first().locator("td").nth(1).innerText()).trim();
  const yumusak = await yumusakGezinmeIsareti(page);
  await page.getByText("Filtrele", { exact: true }).click();
  await page.getByRole("form", { name: "Rapor süzgeci" }).getByLabel("Ara").fill(ilkAd.split(" ").at(-1)!);
  await page.getByRole("form", { name: "Rapor süzgeci" }).getByRole("button", { name: "Uygula" }).click();
  await expect(page).toHaveURL(/donem=tum&q=/);
  await expect(siralama(page).locator("tbody tr").first()).toContainText(ilkAd);
  expect(await yumusak()).toBe(true);

  await page.getByLabel("Dönem (ay)").fill("2026-10");
  await page.getByRole("button", { name: "Göster" }).click();
  await expect(page).toHaveURL(/donem=2026-10.*q=|q=.*donem=2026-10/);
  // Arama yalnız adreste değil formda ve uygulanan süzgeçte de kalır.
  await expect(page.getByRole("list", { name: "Etkin süzgeçler" }).getByText(/^Ara: /)).toBeVisible();
  await page.getByText(/^Filtrele/).click();
  await expect(page.getByRole("form", { name: "Rapor süzgeci" }).getByLabel("Ara")).toHaveValue(ilkAd.split(" ").at(-1)!);

  await page.goto("/my-report?satici=cm0000000000000000000000x&donem=tum");
  await expect(page).toHaveURL(/\/my-report\?donem=tum$/);
});

test("iskelet 4 kartla eşleşir", async ({ page }) => {
  await kpiIskeletiEslesir(page, "/my-report");
});

