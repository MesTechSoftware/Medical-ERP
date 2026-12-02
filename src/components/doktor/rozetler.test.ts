import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Decimal from "decimal.js";

import { describe, expect, it } from "vitest";

import { DurumRozetleri } from "./DurumRozetleri";
import { BakiyeHucresi, bakiyeEtiketi } from "./bakiye";

// Cari listesi ve yan panelin durum rozetleri — KABUL_KRITERLERI A-12-5, A-13-3; spec Ü-18 §3.3.

const LIMITSIZ = { limitAsildi: false };
const ciz = (p: Parameters<typeof DurumRozetleri>[0]) => renderToStaticMarkup(createElement(DurumRozetleri, p));
const rozetler = (h: string) => [...h.matchAll(/<span[^>]*>([^<]+)<\/span>/g)].map((m) => m[1]);

describe("DurumRozetleri", () => {
  it("aktif yeşil, pasif gri", () => {
    expect(ciz({ status: "AKTIF", eksikFatura: false, risk: LIMITSIZ })).toContain("bg-positive-bg");
    const pasif = ciz({ status: "PASIF", eksikFatura: false, risk: LIMITSIZ });
    expect(rozetler(pasif)).toEqual(["Pasif"]);
    expect(pasif).toContain("bg-neutral-bg");
  });

  it("eksik fatura turuncu (A-13-3)", () => {
    const h = ciz({ status: "AKTIF", eksikFatura: true, risk: LIMITSIZ });
    expect(rozetler(h)).toEqual(["Aktif", "Eksik fatura"]);
    expect(h).toMatch(/bg-critical-bg[^>]*>Eksik fatura/);
  });

  it("limit aşımı kırmızı; ipucunda tutar yok — tutar yalnız <Tutar> ile (A-12-5, Ü-3-1)", () => {
    const h = ciz({ status: "AKTIF", eksikFatura: false, risk: { limitAsildi: true } });
    expect(h).toMatch(/bg-negative-bg[^>]*>Limit aşıldı/);
    expect(h).toContain('title="Risk kredi limitini aşıyor; tutarlar yan panelde"');
    expect(h).not.toContain("₺");
  });

  it("limite eşit risk rozet taşımaz", () => {
    const h = ciz({ status: "AKTIF", eksikFatura: false, risk: { limitAsildi: false } });
    expect(rozetler(h)).toEqual(["Aktif"]);
  });

  it("üçü birden sırayla", () => {
    const h = ciz({ status: "PASIF", eksikFatura: true, risk: { limitAsildi: true } });
    expect(rozetler(h)).toEqual(["Pasif", "Eksik fatura", "Limit aşıldı"]);
  });
});

describe("BakiyeHucresi — K-2: çıplak negatif yok", () => {
  const ciz2 = (b: string, yon: "BORC" | "ALACAK" | "KAPALI" = Number.parseFloat(b) > 0 ? "BORC" : Number.parseFloat(b) < 0 ? "ALACAK" : "KAPALI") =>
    renderToStaticMarkup(createElement(BakiyeHucresi, { bakiye: new Decimal(b), yon, sinif: "DOKTOR" }));

  it("borç: tutar ve Doktor borçlu", () => {
    const h = ciz2("1250.5");
    expect(h).toContain("₺1.250,50");
    expect(h).toContain("Doktor borçlu");
  });

  it("avans: mutlak tutar ve alacaklı", () => {
    const h = ciz2("-300");
    expect(h).toContain("₺300,00");
    expect(h).not.toMatch(/-₺|-300/);
    expect(h).toContain("Doktor alacaklı (avans)");
  });

  it("sıfır: kapalı", () => {
    expect(ciz2("0")).toContain("Bakiye kapalı");
  });

  it("taban etiketi hücrede yazılmaz (başlıktadır — Ü-3-1)", () => {
    expect(ciz2("10")).not.toContain("data-taban");
  });
});

describe("bakiyeEtiketi — metin carinin sınıfından (X-8-13)", () => {
  it("bayi: Bayi borçlu / Bayi alacaklı; doktor bugünkü metin; ikisinde sıfır Bakiye kapalı", () => {
    expect(["BORC", "ALACAK", "KAPALI"].map((y) => bakiyeEtiketi(y as "BORC", "BAYI"))).toEqual(["Bayi borçlu", "Bayi alacaklı", "Bakiye kapalı"]);
    expect(["BORC", "ALACAK", "KAPALI"].map((y) => bakiyeEtiketi(y as "BORC", "DOKTOR"))).toEqual([
      "Doktor borçlu",
      "Doktor alacaklı (avans)",
      "Bakiye kapalı",
    ]);
  });

  it("tablo hücresi sınıfın metnini yazar", () => {
    const h = renderToStaticMarkup(createElement(BakiyeHucresi, { bakiye: new Decimal("10"), yon: "BORC", sinif: "BAYI" }));
    expect(h).toContain("Bayi borçlu");
    expect(h).not.toContain("Doktor");
  });
});
