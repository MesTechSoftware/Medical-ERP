import { test, expect, type Page } from "@playwright/test";
import { CARI_ACIK, CARI_KAPALI_NOTU, kpiIskeletiEslesir, kpiKartlariTasmaz, sorgu } from "../helpers";

/** ADR-010 — masaüstü (fare) KPI yerleşimi ve içeriği; yerleşim satırın kendi genişliğinden (KpiSatiri). */

const DASHBOARD_KPI = ["Ciro", ...(CARI_ACIK ? ["Tahsilat"] : []), "Bekleyen sipariş", "Kargolanacak"];
const kutular = (page: Page) =>
  Promise.all(DASHBOARD_KPI.map(async (ad) => (await page.getByRole("group", { name: ad, exact: true }).boundingBox())!));

test("dashboard 1280 px: KPI'lar tek sırada, birincil iki birim; taban etiketi ve karşılaştırma notu yazılı", async ({ page }) => {
  await page.goto("/dashboard");
  const ciro = page.getByRole("group", { name: "Ciro", exact: true });
  await expect(ciro).toContainText("KDV hariç");
  await expect(ciro).toContainText("Bu ay · geçen ayın aynı günlerine göre");
  if (CARI_ACIK) await expect(page.getByRole("group", { name: "Tahsilat", exact: true })).toContainText("KDV dahil");
  await expect(page.getByRole("group", { name: "Bekleyen sipariş" })).toContainText("şu an");
  const [c, ...diger] = await kutular(page);
  const y = [c, ...diger].map((k) => k.y);
  expect(Math.max(...y) - Math.min(...y), "tek sıra").toBeLessThanOrEqual(1);
  expect(c.width, "birincil iki birim").toBeGreaterThan(diger[0].width * 1.8);
  await kpiKartlariTasmaz(page);
});

test.describe("1024 px (orta düzen)", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("birincil tam satır, diğerleri aynı sırada; değerler kartında", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const satir = (await page.locator("[data-kpi-satiri]").boundingBox())!;
    const [c, ...diger] = await kutular(page);
    const y = diger.map((k) => k.y);
    expect(Math.abs(c.width - satir.width), "birincil tam genişlik").toBeLessThanOrEqual(2);
    expect(Math.max(...y) - Math.min(...y), "diğerleri aynı sırada").toBeLessThanOrEqual(1);
    expect(diger[0].y, "diğerleri birincilin altında").toBeGreaterThan(c.y);
    await kpiKartlariTasmaz(page);
  });

  test("dashboard KPI iskeleti gerçek yerleşimle kart kart eşleşir", async ({ page }) => {
    await kpiIskeletiEslesir(page, "/dashboard");
  });
});

test("dashboard ve raporlar KPI iskeleti gerçek yerleşimle kart kart eşleşir (1280 px)", async ({ page }) => {
  await kpiIskeletiEslesir(page, "/dashboard");
  await kpiIskeletiEslesir(page, "/reports");
});

test("raporlar: dönem KPI'ları; tüm zamanlarda karşılaştırma yok; satıcı tablosunda son 6 ay", async ({ page }) => {
  await page.goto("/reports");
  const ciro = page.getByRole("group", { name: "Dönem Cirosu" });
  await expect(ciro).toContainText("KDV hariç");
  await expect(ciro).toContainText("geçen ayın aynı günlerine göre");
  if (CARI_ACIK) await expect(page.getByRole("group", { name: "Dönem Tahsilatı" })).toContainText("KDV dahil");
  await expect(page.getByRole("group", { name: "Dönem Hakedişi" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Dönem İadesi" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Son 6 ay" })).toBeVisible();
  await kpiKartlariTasmaz(page);

  await page.goto("/reports?donem=tum");
  await expect(page.getByRole("group", { name: "Dönem Cirosu" })).not.toContainText("göre");
});

test("doktor detayı: Cari Bakiye birincil KPI, yön etiketiyle; sorumlu satıcı bilgi kartında", async ({ page }) => {
  test.skip(!CARI_ACIK, CARI_KAPALI_NOTU);
  const [d] = await sorgu<{ id: string }>(`SELECT id FROM "Doctor" ORDER BY "createdAt" LIMIT 1`);
  await page.goto(`/doctors/${d.id}`);
  const bakiye = page.getByRole("group", { name: "Cari Bakiye" });
  await expect(bakiye).toContainText("KDV dahil");
  await expect(bakiye).toContainText(/Doktor borçlu|Doktor alacaklı|Bakiye kapalı/);
  await expect(page.getByText("Sorumlu satıcı")).toBeVisible();
  await kpiKartlariTasmaz(page);
});
