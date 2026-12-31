import { describe, expect, it, vi } from "vitest";

const modul = vi.hoisted(() => ({ acik: true }));
vi.mock("@/lib/modul", () => ({ modulAcikMi: () => modul.acik }));
const { ANA_MENU, MENU_GRUPLARI, YALNIZ_YONETICI, gorunurGruplar, gorunurOzetler } = await import("@/components/menu");

describe("menü grupları (Ü-42 M6)", () => {
  it("ANA_MENU grupların düz birleşimidir; her sayfa bir kez", () => {
    expect(ANA_MENU.map((n) => n.href)).toEqual(MENU_GRUPLARI.flatMap((g) => g.ogeler.map((n) => n.href)));
    expect(new Set(ANA_MENU.map((n) => n.href)).size).toBe(ANA_MENU.length);
    expect(ANA_MENU).toHaveLength(16);
  });
  it("YONETICI bütün sayfaları, dört grupta görür", () => {
    const g = gorunurGruplar("YONETICI");
    expect(g.map((x) => x.baslik)).toEqual(["Operasyon", "Katalog & Cari", "Pazarlama", "Yönetim & Rapor"]);
    expect(g.flatMap((x) => x.ogeler)).toHaveLength(ANA_MENU.length);
  });
  it("OPERASYON yalnız-yönetici sayfaları görmez; boşalan grup çizilmez", () => {
    const g = gorunurGruplar("OPERASYON");
    for (const n of g.flatMap((x) => x.ogeler)) expect(YALNIZ_YONETICI.has(n.href)).toBe(false);
    expect(g.find((x) => x.baslik === "Operasyon")!.ogeler.map((n) => n.href)).not.toContain("/approvals");
    expect(g.every((x) => x.ogeler.length > 0)).toBe(true);
  });
  it("Pazarlama › Kongreler; YONETICI ve OPERASYON görür; modül kapalıyken öğe ve boş grup çizilmez (K-6-8, K-6-13)", () => {
    const pazarlama = (rol: "YONETICI" | "OPERASYON") => gorunurGruplar(rol).find((x) => x.baslik === "Pazarlama");
    modul.acik = true;
    for (const rol of ["YONETICI", "OPERASYON"] as const) {
      expect(pazarlama(rol)!.ogeler.map((n) => [n.href, n.label])).toEqual([["/congress", "Kongreler"]]);
    }
    expect(ANA_MENU.filter((n) => n.href === "/congress")).toHaveLength(1);
    expect(YALNIZ_YONETICI.has("/congress")).toBe(false);
    modul.acik = false;
    try {
      expect(pazarlama("YONETICI")).toBeUndefined();
      expect(pazarlama("OPERASYON")).toBeUndefined();
      expect(gorunurGruplar("YONETICI").flatMap((x) => x.ogeler.map((n) => n.href))).not.toContain("/congress");
    } finally {
      modul.acik = true;
    }
  });
  it("cari takibi kapalıyken Tahsilatlar menüde ve sayfa şeridinde yoktur, açıkken vardır (X-11-3)", () => {
    const menude = (rol: "YONETICI" | "OPERASYON") => gorunurGruplar(rol).some((g) => g.ogeler.some((n) => n.href === "/collections"));
    for (const rol of ["YONETICI", "OPERASYON"] as const) {
      expect([menude(rol), gorunurOzetler(rol).includes("/collections")]).toEqual([true, true]);
      modul.acik = false;
      try {
        expect([menude(rol), gorunurOzetler(rol).includes("/collections")]).toEqual([false, false]);
      } finally {
        modul.acik = true;
      }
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
