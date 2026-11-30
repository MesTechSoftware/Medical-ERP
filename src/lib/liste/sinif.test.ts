import { describe, expect, it } from "vitest";

import { sinifCoz, sinifEtiketi } from "./sinif";

// Ortak hesap sınıfı süzgeci — KABUL_KRITERLERI X-8-5 (KARARLAR §5.24 (a)).

describe("hesap sınıfı süzgeci", () => {
  it("DOKTOR ve BAYI çözülür; geçersiz, küçük harf ve boş değer yok sayılır; ilk değer okunur", () => {
    expect(sinifCoz({ sinif: "DOKTOR" })).toBe("DOKTOR");
    expect(sinifCoz({ sinif: "BAYI" })).toBe("BAYI");
    expect(sinifCoz({ sinif: "bayi" })).toBeNull();
    expect(sinifCoz({ sinif: "KURUM" })).toBeNull();
    expect(sinifCoz({ sinif: "" })).toBeNull();
    expect(sinifCoz({})).toBeNull();
    expect(sinifCoz({ sinif: ["BAYI", "DOKTOR"] })).toBe("BAYI");
  });

  it("etiket Cariler'le aynıdır", () => {
    expect(sinifEtiketi("DOKTOR")).toBe("Sınıf: Doktor");
    expect(sinifEtiketi("BAYI")).toBe("Sınıf: Bayi");
  });
});
