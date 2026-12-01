import { describe, expect, it } from "vitest";

import { katilimFormu } from "./form";

// Katılım formunun masraf alanları — para kolonları DECIMAL(18,2) (KARARLAR §5.24; K-6 şeması).

const form = (registrationFee: string) => {
  const fd = new FormData();
  fd.set("doctorId", "d1");
  fd.set("registrationFee", registrationFee);
  fd.set("reason", "Bilimsel program");
  fd.set("specialtyDeclared", "on");
  return katilimFormu(fd);
};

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
