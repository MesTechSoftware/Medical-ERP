import { describe, expect, it } from "vitest";

import { silinecekYedekler } from "@/lib/yedek-saklama";

const ad = (gun: string, saat = "02-00") => `backup-${gun}-${saat}.dump.age`;
/** `son` dahil geriye doğru `adet` günün yedekleri. */
const gunler = (son: string, adet: number) =>
  Array.from({ length: adet }, (_, i) => ad(new Date(Date.parse(`${son}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)));
const kalanlar = (adlar: string[]) => {
  const sil = new Set(silinecekYedekler(adlar));
  return adlar.filter((a) => !sil.has(a));
};

describe("silinecekYedekler — 14 gün + 8 hafta + 12 ay (KARARLAR §1.6(3))", () => {
  it("dosya yoksa ve tek yedek varsa hiçbir şey silinmez, tek yedek ne kadar eski olursa olsun", () => {
    expect(silinecekYedekler([])).toEqual([]);
    expect(silinecekYedekler([ad("2020-01-01")])).toEqual([]);
  });

  it("iki yıllık günlük yedekten günlük, haftalık (pazar) ve aylık (ay sonu) kopyalar kalır; yıl sınırı aşılır", () => {
    const hepsi = gunler("2027-01-20", 730); // çarşamba
    expect(kalanlar(hepsi)).toEqual([
      ...gunler("2027-01-20", 14), // 07.01'e kadar; bu haftayı, 17.01 ve 10.01 haftalarını ve ocağı da karşılar
      ad("2027-01-03"),
      ad("2026-12-31"),
      ad("2026-12-27"),
      ad("2026-12-20"),
      ad("2026-12-13"),
      ad("2026-12-06"),
      ad("2026-11-30"),
      ...["2026-10-31", "2026-09-30", "2026-08-31", "2026-07-31", "2026-06-30", "2026-05-31", "2026-04-30", "2026-03-31", "2026-02-28"].map((g) => ad(g)),
    ]);
  });

  it("alınmamış gün sayılmaz: aralıklı 14 yedek günü de kalır", () => {
    const adlar = Array.from({ length: 14 }, (_, i) => ad(`2026-${String(12 - Math.floor(i / 2)).padStart(2, "0")}-${i % 2 ? "05" : "20"}`));
    expect(silinecekYedekler(adlar)).toEqual([]);
  });

  it("son 14 günün aynı gün alınan bütün yedekleri kalır; eski günün yalnız en yenisi dönem kopyası olur", () => {
    const adlar = [ad("2026-12-28", "23-10"), ...gunler("2026-12-28", 14), ad("2026-11-30", "23-10"), ad("2026-11-30")];
    expect(silinecekYedekler(adlar)).toEqual([ad("2026-11-30")]);
  });

  it("şifreli yedek adına uymayan dosya listelenmez", () => {
    const yabanci = ["backup-2020-01-01-02-00.dump", "notlar.txt", "backup-2020-01-01.dump.age", "x-backup-2020-01-01-02-00.dump.age"];
    expect(silinecekYedekler([...gunler("2026-12-28", 400), ...yabanci]).filter((a) => yabanci.includes(a))).toEqual([]);
  });
});
