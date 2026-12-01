import { describe, expect, it } from "vitest";
import {
  BOS_SUZGEC,
  SAHIPSIZ,
  SINIF_SEKMELERI,
  bosDurum,
  etkinSuzgecler,
  korunanlar,
  raporAdresi,
  saticiAdresi,
  sekmeAdresi,
  siralamaBasligi,
  suzgecCoz,
  type RaporSuzgeci,
} from "./suzgec";

const S = (ek: Partial<RaporSuzgeci>): RaporSuzgeci => ({ ...BOS_SUZGEC, ...ek });

describe("rapor süzgeci (spec Ü-27 §3.3)", () => {
  it("gidiş-dönüş; dönem korunur; ilk sayfa yazılmaz", () => {
    expect(suzgecCoz({})).toEqual(BOS_SUZGEC);
    expect(raporAdresi(BOS_SUZGEC, { page: 1 })).toBe("/reports");
    const s = suzgecCoz({ donem: "2026-10", satici: "u-1", q: "ışık" });
    expect(s).toEqual({ donem: "2026-10", sinif: null, satici: "u-1", q: "ışık" });
    expect(raporAdresi(s, { page: 2, per: 50 })).toBe("/reports?donem=2026-10&satici=u-1&q=%C4%B1%C5%9F%C4%B1k&page=2&per=50");
  });

  it("geçersiz dönem düşer, tüm zamanlar kalır; sahipsiz geçerli", () => {
    expect(suzgecCoz({ donem: "2026-13" }).donem).toBeNull();
    expect(suzgecCoz({ donem: "x" }).donem).toBeNull();
    expect(suzgecCoz({ donem: "tum" }).donem).toBe("tum");
    expect(suzgecCoz({ satici: SAHIPSIZ }).satici).toBe(SAHIPSIZ);
    expect(suzgecCoz({ q: "x".repeat(150) }).q).toHaveLength(100);
  });

  it("hesap sınıfı: çözülür, adres ve dönem seçicisi korur; Bayiler'de satıcı ve Sahipsiz düşer (X-8-5, X-8-6)", () => {
    expect(suzgecCoz({ sinif: "DOKTOR", satici: "u-1" })).toMatchObject({ sinif: "DOKTOR", satici: "u-1" });
    expect(suzgecCoz({ sinif: "BAYI", satici: "u-1" })).toMatchObject({ sinif: "BAYI", satici: null });
    expect(suzgecCoz({ sinif: "BAYI", satici: SAHIPSIZ })).toMatchObject({ sinif: "BAYI", satici: null });
    expect(suzgecCoz({ sinif: "x" }).sinif).toBeNull();
    const s = S({ donem: "2026-10", sinif: "DOKTOR", q: "x" });
    expect(raporAdresi(s)).toBe("/reports?donem=2026-10&sinif=DOKTOR&q=x");
    expect(korunanlar(s)).toEqual({ sinif: "DOKTOR", q: "x" });
    // Sınıf sekmededir: etkin süzgeç çipi ve boş durum onu süzgeç saymaz (X-8-5, X-8-17).
    expect(etkinSuzgecler(s, () => undefined).map((e) => e.anahtar)).toEqual(["q"]);
    expect(bosDurum(S({ sinif: "BAYI" }))).toBe("hic-kayit");
    // Satıcı Performansı'ndaki ad bağlantısı sınıfı taşımaz (satıcı + Bayiler boş liste olurdu).
    expect(saticiAdresi(S({ donem: "2026-10", sinif: "BAYI" }), "u-2")).toBe("/reports?donem=2026-10&satici=u-2");
  });

  it("dönem seçicinin gizli alanları ve satıcı bağlantısı", () => {
    expect(korunanlar(S({ donem: "2026-10", satici: "u-1" }))).toEqual({ satici: "u-1" });
    expect(korunanlar(BOS_SUZGEC)).toEqual({});
    expect(saticiAdresi(S({ donem: "2026-10", q: "x" }), "u-2")).toBe("/reports?donem=2026-10&satici=u-2");
  });

  it("etiketler; adı bilinmeyen satıcı etiketsiz; boş durum", () => {
    const ad = (id: string) => (id === "u-1" ? "Ali" : undefined);
    expect(etkinSuzgecler(S({ donem: "2026-10", satici: "u-1", q: "x" }), ad).map((e) => [e.etiket, e.kaldirAdresi])).toEqual([
      ["Satıcı: Ali", "/reports?donem=2026-10&q=x"],
      ["Ara: x", "/reports?donem=2026-10&satici=u-1"],
    ]);
    expect(etkinSuzgecler(S({ satici: SAHIPSIZ }), ad).map((e) => e.etiket)).toEqual(["Sahipsiz"]);
    expect(etkinSuzgecler(S({ satici: "u-9" }), ad)).toEqual([]);
    expect(bosDurum(S({ donem: "2026-10" }))).toBe("hic-kayit");
    expect(bosDurum(S({ q: "x" }))).toBe("suzgecli");
  });
});

describe("sınıf sekmeleri (X-8-17)", () => {
  it("Tümü · Doktorlar · Bayiler; başlık sekmeye göre", () => {
    expect(SINIF_SEKMELERI.map((t) => [t.etiket, t.sinif])).toEqual([
      ["Tümü", null],
      ["Doktorlar", "DOKTOR"],
      ["Bayiler", "BAYI"],
    ]);
    expect([null, "DOKTOR", "BAYI"].map((x) => siralamaBasligi(x as "DOKTOR" | null))).toEqual([
      "Cari Ciro Sıralaması",
      "Doktor Ciro Sıralaması",
      "Bayi Ciro Sıralaması",
    ]);
  });

  it("geçişte dönem, per ve q korunur; Bayiler'de satıcı düşer; sayfa sıfırlanır", () => {
    const s = S({ donem: "2026-10", satici: "u-1", q: "x" });
    expect(sekmeAdresi(s, "DOKTOR", 50)).toBe("/reports?donem=2026-10&sinif=DOKTOR&satici=u-1&q=x&per=50");
    expect(sekmeAdresi(s, "BAYI", 50)).toBe("/reports?donem=2026-10&sinif=BAYI&q=x&per=50");
    expect(sekmeAdresi(S({ ...s, sinif: "BAYI", satici: null }), null)).toBe("/reports?donem=2026-10&q=x");
  });
});

describe("Raporum yolu (Ü-33)", () => {
  it("adres ve etiket `/my-report`'u yazar, dönemi korur; varsayılan `/reports` kalır", () => {
    const s = { ...BOS_SUZGEC, donem: "2026-10", q: "ada" };
    expect(raporAdresi(s, { page: 2 }, "/my-report")).toBe("/my-report?donem=2026-10&q=ada&page=2");
    expect(etkinSuzgecler(s, () => undefined, "/my-report")).toEqual([{ anahtar: "q", etiket: "Ara: ada", kaldirAdresi: "/my-report?donem=2026-10" }]);
    expect(raporAdresi(s)).toBe("/reports?donem=2026-10&q=ada");
  });
});
