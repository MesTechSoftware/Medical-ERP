import { describe, expect, it } from "vitest";

import { etkinlikFormu, katilimFormu } from "./form";

// Katılım formunun masraf alanları — para kolonları DECIMAL(18,2) (KARARLAR §5.24; K-6 şeması).

const form = (registrationFee: string) => {
  const fd = new FormData();
  fd.set("doctorId", "d1");
  fd.set("registrationFee", registrationFee);
  fd.set("reason", "Bilimsel program");
  return katilimFormu(fd);
};

describe("katilimFormu — uzmanlık beyanı yok (K-6-2, §5.25 (l))", () => {
  it("beyan alanı olmadan veri döner; KatilimVerisi beyan taşımaz", () => {
    const { veri, hatalar } = form("100");
    expect(hatalar).toEqual([]);
    expect(veri).not.toBeNull();
    expect(Object.keys(veri!)).not.toContain("specialtyDeclared");
  });
});

describe("etkinlikFormu — bildirim alanı yok (K-6-6)", () => {
  it("gönderilen bildirim tarihi ve referansı veriye girmez", () => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ name: "K", startDate: "2026-12-01", endDate: "2026-12-02", location: "Ankara", isAbroad: "0", notificationDate: "2026-11-01", notificationRef: "BLD-1" })) fd.set(k, v);
    const { veri } = etkinlikFormu(fd);
    expect(Object.keys(veri!).sort()).toEqual(["endDate", "isAbroad", "location", "name", "quota", "specialty", "startDate"]);
  });
});

describe("katilimFormu masraf alanları", () => {
  it("16 tam basamak ve iki ondalık kabul edilir", () => {
    expect(form("9999999999999999,99").veri?.registrationFee.toFixed(2)).toBe("9999999999999999.99");
  });

  it("kolona sığmayan tutar veritabanına gitmeden alan hatası verir", () => {
    const { veri, hatalar } = form("12345678901234567");
    expect(veri).toBeNull();
    expect(hatalar).toEqual([{ kademe: "SERT", kural_kodu: "GECERSIZ_TUTAR", parametreler: {}, alan: "registrationFee" }]);
  });

  it("ikiden çok ondalık reddedilir", () => {
    expect(form("10,555").hatalar.map((h) => h.kural_kodu)).toEqual(["GECERSIZ_TUTAR"]);
  });
});
