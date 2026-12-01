import { describe, expect, it } from "vitest";

import { asilanSinirlar, bildirimDurumu, buYil, etkinlikYili, gunCoz, gunMetni, sinirBildirimleri, type SinirGirdisi } from "./kural";

// Kongre kütüğünün saf kuralları — KABUL_KRITERLERI K-6-3, K-6-4, K-6-6 (KARARLAR §5.24).

const gun = (m: string) => gunCoz(m)!;

describe("bildirimDurumu (K-6-6)", () => {
  it("bildirim tarihi boşsa 'girilmedi'", () => {
    expect(bildirimDurumu({ startDate: gun("2026-12-20"), notificationDate: null })).toBe("girilmedi");
  });

  it("başlangıçtan 14 gün önce: geç; tam 15 gün: uyarı yok; daha önce: uyarı yok", () => {
    expect(bildirimDurumu({ startDate: gun("2026-12-20"), notificationDate: gun("2026-12-06") })).toBe("gec");
    expect(bildirimDurumu({ startDate: gun("2026-12-20"), notificationDate: gun("2026-12-05") })).toBeNull();
    expect(bildirimDurumu({ startDate: gun("2026-12-20"), notificationDate: gun("2026-11-01") })).toBeNull();
  });

  it("bildirim başlangıçtan sonra girilmişse de geçtir; yıl ve ay sınırını aşan aralık doğru sayılır", () => {
    expect(bildirimDurumu({ startDate: gun("2026-12-20"), notificationDate: gun("2026-12-21") })).toBe("gec");
    expect(bildirimDurumu({ startDate: gun("2027-01-10"), notificationDate: gun("2026-12-26") })).toBeNull(); // 15 gün
    expect(bildirimDurumu({ startDate: gun("2027-01-10"), notificationDate: gun("2026-12-27") })).toBe("gec"); // 14 gün
  });
});

describe("yıl (K-6-3)", () => {
  it("destek sayısının yılı etkinliğin başlangıç yılıdır — bugünün yılı değil", () => {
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

describe("sınırlar (K-6-4)", () => {
  const temel: SinirGirdisi = { yil: 2026, yillik: 0, yurtdisi: 0, isAbroad: false, aktifKatilimci: 0, quota: null };
  const kodlar = (g: Partial<SinirGirdisi>) => asilanSinirlar({ ...temel, ...g }).map((a) => a.kural);

  it("yıllık: 2. destek sınırdadır, 3. aşar", () => {
    expect(kodlar({ yillik: 1 })).toEqual([]);
    expect(kodlar({ yillik: 2 })).toEqual(["KONGRE_YILLIK_LIMIT"]);
  });

  it("yurt dışı sınırı yalnız yurt dışı etkinlikte sayılır", () => {
    expect(kodlar({ yurtdisi: 2, yillik: 1, isAbroad: false })).toEqual([]);
    expect(kodlar({ yurtdisi: 2, yillik: 1, isAbroad: true })).toEqual(["KONGRE_YURTDISI_LIMIT"]);
  });

  it("kontenjan: aktif katılımcı kontenjana ulaştıysa doludur; boş kontenjan sınırsızdır", () => {
    expect(kodlar({ quota: 3, aktifKatilimci: 2 })).toEqual([]);
    expect(kodlar({ quota: 3, aktifKatilimci: 3 })).toEqual(["KONGRE_KONTENJAN"]);
    expect(kodlar({ quota: null, aktifKatilimci: 999 })).toEqual([]);
  });

  it("birden çok sınır birlikte döner; parametreler metne gider", () => {
    const a = asilanSinirlar({ ...temel, yillik: 2, yurtdisi: 2, isAbroad: true, quota: 1, aktifKatilimci: 1 });
    expect(a.map((x) => x.kural)).toEqual(["KONGRE_KONTENJAN", "KONGRE_YILLIK_LIMIT", "KONGRE_YURTDISI_LIMIT"]);
    expect(a[1].parametreler).toEqual({ yil: 2026, sayi: 2, sinir: 2 });
  });

  it("OPERASYON'a SERT (yalnız yönetici notuyla), YONETICI'ye YUMUSAK — onay bloğu yok (§5.24 (j))", () => {
    const a = asilanSinirlar({ ...temel, yillik: 2 });
    expect(sinirBildirimleri(a, "OPERASYON")).toEqual([
      { kademe: "SERT", kural_kodu: "KONGRE_YILLIK_LIMIT", parametreler: { yil: 2026, sayi: 2, sinir: 2, yoneticiGerekir: 1 } },
    ]);
    expect(sinirBildirimleri(a, "YONETICI")).toEqual([{ kademe: "YUMUSAK", kural_kodu: "KONGRE_YILLIK_LIMIT", parametreler: { yil: 2026, sayi: 2, sinir: 2 } }]);
  });
});
