import { describe, expect, it, vi } from "vitest";

const modul = vi.hoisted(() => ({ acik: true }));
vi.mock("@/lib/modul", () => ({ modulAcikMi: () => modul.acik }));
const { ANA_MENU, MENU_GRUPLARI, YALNIZ_YONETICI, gorunurGruplar } = await import("@/components/menu");

describe("menü grupları (Ü-42 M6)", () => {
  it("ANA_MENU grupların düz birleşimidir; her sayfa bir kez", () => {
    expect(ANA_MENU.map((n) => n.href)).toEqual(MENU_GRUPLARI.flatMap((g) => g.ogeler.map((n) => n.href)));
    expect(new Set(ANA_MENU.map((n) => n.href)).size).toBe(ANA_MENU.length);
    expect(ANA_MENU).toHaveLength(16);
  });
  it("YONETICI bütün sayfaları, üç grupta görür", () => {
    const g = gorunurGruplar("YONETICI");
    expect(g.map((x) => x.baslik)).toEqual(["Operasyon", "Katalog & Cari", "Yönetim & Rapor"]);
    expect(g.flatMap((x) => x.ogeler)).toHaveLength(ANA_MENU.length);
  });
  it("OPERASYON yalnız-yönetici sayfaları görmez; boşalan grup çizilmez", () => {
    const g = gorunurGruplar("OPERASYON");
    for (const n of g.flatMap((x) => x.ogeler)) expect(YALNIZ_YONETICI.has(n.href)).toBe(false);
    expect(g.find((x) => x.baslik === "Operasyon")!.ogeler.map((n) => n.href)).not.toContain("/approvals");
    expect(g.every((x) => x.ogeler.length > 0)).toBe(true);
  });
  it("Bilimsel Toplantılar Operasyon grubunun sonunda; YONETICI ve OPERASYON görür, modül kapalıyken kimse (K-6-8)", () => {
    const hrefler = (rol: "YONETICI" | "OPERASYON") => gorunurGruplar(rol).find((x) => x.baslik === "Operasyon")!.ogeler.map((n) => n.href);
    modul.acik = true;
    expect(hrefler("YONETICI").at(-1)).toBe("/congress");
    expect(hrefler("OPERASYON").at(-1)).toBe("/congress");
    expect(YALNIZ_YONETICI.has("/congress")).toBe(false);
    modul.acik = false;
    try {
      expect(hrefler("YONETICI")).not.toContain("/congress");
      expect(hrefler("OPERASYON")).not.toContain("/congress");
    } finally {
      modul.acik = true;
    }
  });
  it("Katalog & Cari: Doktorlar ve Bayiler iki giriş; ikisini de YONETICI ve OPERASYON görür (X-8-10)", () => {
    for (const rol of ["YONETICI", "OPERASYON"] as const) {
      const katalog = gorunurGruplar(rol).find((x) => x.baslik === "Katalog & Cari")!.ogeler;
      expect(katalog.slice(0, 2).map((n) => [n.href, n.label])).toEqual([
        ["/doctors", "Doktorlar"],
        ["/dealers", "Bayiler"],
      ]);
    }
    expect(YALNIZ_YONETICI.has("/dealers")).toBe(false);
  });
  it("menü sayısı yalnız verilen sayfaya işlenir", () => {
    const n = gorunurGruplar("YONETICI", { "/approvals": 3 }).flatMap((x) => x.ogeler);
    expect(n.find((x) => x.href === "/approvals")!.sayi).toBe(3);
    expect(n.find((x) => x.href === "/orders")!.sayi).toBeUndefined();
  });
});
