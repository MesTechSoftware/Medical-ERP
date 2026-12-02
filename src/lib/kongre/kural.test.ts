import { describe, expect, it } from "vitest";

import { asilanSinirlar, buYil, DURUM_METNI, etkinlikYili, gunCoz, gunMetni, kongreDurumu, sinirBildirimleri } from "./kural";
import { bugun } from "@/lib/zaman";

// Kongrelerin saf kuralları — KABUL_KRITERLERI K-6-3, K-6-4 (KARARLAR §5.24, §5.25).

const gun = (m: string) => gunCoz(m)!;

describe("yıl (K-6-3)", () => {
  it("katılım sayısının yılı kongrenin başlangıç yılıdır — bugünün yılı değil", () => {
    expect(etkinlikYili(gun("2026-12-31"))).toBe(2026);
    expect(etkinlikYili(gun("2027-01-01"))).toBe(2027);
  });

  it("'bu yıl' İstanbul gününden: 1 Ocak 01:00 İstanbul (31 Aralık 22:00 UTC) yeni yıldır", () => {
    expect(buYil(new Date("2026-12-31T22:00:00Z"))).toBe(2027);
    expect(buYil(new Date("2026-12-31T20:59:59Z"))).toBe(2026); // 31 Aralık 23:59:59 İstanbul
  });
});

describe("gün ayrıştırma", () => {
  it("takvimde olmayan gün ve bozuk metin reddedilir; gidiş-dönüş", () => {
    expect(gunCoz("2026-02-30")).toBeNull();
    expect(gunCoz("30.11.2026")).toBeNull();
    expect(gunCoz("")).toBeNull();
    expect(gunMetni(gun("2026-11-30"))).toBe("2026-11-30");
  });
});

describe("yalnız kontenjan (K-6-4, §5.25 (l))", () => {
  const kodlar = (aktifKatilimci: number, quota: number | null) => asilanSinirlar({ aktifKatilimci, quota }).map((a) => a.kural);

  it("aktif katılımcı kontenjana ulaştıysa doludur; boş kontenjan sınırsızdır", () => {
    expect(kodlar(2, 3)).toEqual([]);
    expect(kodlar(3, 3)).toEqual(["KONGRE_KONTENJAN"]);
    expect(kodlar(999, null)).toEqual([]);
    expect(asilanSinirlar({ aktifKatilimci: 1, quota: 1 })[0].parametreler).toEqual({ kontenjan: 1 });
  });

  it("OPERASYON'a SERT (yalnız yönetici notuyla), YONETICI'ye YUMUSAK — onay bloğu yok (§5.24 (j))", () => {
    const a = asilanSinirlar({ aktifKatilimci: 1, quota: 1 });
    expect(sinirBildirimleri(a, "OPERASYON")).toEqual([{ kademe: "SERT", kural_kodu: "KONGRE_KONTENJAN", parametreler: { kontenjan: 1, yoneticiGerekir: 1 } }]);
    expect(sinirBildirimleri(a, "YONETICI")).toEqual([{ kademe: "YUMUSAK", kural_kodu: "KONGRE_KONTENJAN", parametreler: { kontenjan: 1 } }]);
  });
});

describe("kongre durumu (K-6-10) — saklanmaz, İstanbul gününden", () => {
  const k = (bas: string, bit: string) => ({ startDate: gun(bas), endDate: gun(bit) });

  it("başlangıçtan önce Yaklaşan; başlangıç ve bitiş günü dahil Devam ediyor; bitişin ertesi günü Tamamlandı", () => {
    const c = k("2026-12-10", "2026-12-12");
    expect(kongreDurumu(c, gun("2026-12-09"))).toBe("yaklasan");
    expect(kongreDurumu(c, gun("2026-12-10"))).toBe("devam");
    expect(kongreDurumu(c, gun("2026-12-11"))).toBe("devam");
    expect(kongreDurumu(c, gun("2026-12-12"))).toBe("devam");
    expect(kongreDurumu(c, gun("2026-12-13"))).toBe("tamamlandi");
  });

  it("tek günlük kongre o gün devam eder", () => {
    const c = k("2026-12-10", "2026-12-10");
    expect([gun("2026-12-09"), gun("2026-12-10"), gun("2026-12-11")].map((g) => kongreDurumu(c, g))).toEqual(["yaklasan", "devam", "tamamlandi"]);
  });

  it("İstanbul gece yarısı sınırı: 9 Aralık 21:00 UTC (10 Aralık 00:00 İstanbul) başlangıç günüdür", () => {
    const c = k("2026-12-10", "2026-12-10");
    expect(kongreDurumu(c, bugun(new Date("2026-12-09T20:59:59Z")))).toBe("yaklasan");
    expect(kongreDurumu(c, bugun(new Date("2026-12-09T21:00:00Z")))).toBe("devam");
    expect(kongreDurumu(c, bugun(new Date("2026-12-10T21:00:00Z")))).toBe("tamamlandi");
  });

  it("rozet metinleri", () => {
    expect(DURUM_METNI).toEqual({ yaklasan: "Yaklaşan", devam: "Devam ediyor", tamamlandi: "Tamamlandı" });
  });
});
