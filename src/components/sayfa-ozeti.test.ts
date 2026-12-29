import { describe, expect, it, vi } from "vitest";

import { ANA_MENU, OZET_SIRASI, YALNIZ_YONETICI, gorunurOzetler } from "@/components/menu";

// Modüller açıkken; kapalı hâl: menu.test.ts.
vi.mock("@/lib/modul", () => ({ modulAcikMi: () => true }));

// Dashboard'un sayfa şeridi: menüdeki her sayfa için bir kutu, rolün gördüğü kadar.

describe("gorunurOzetler — bütün sayfaların özeti, rolün gördüğü kadar", () => {
  it("menüdeki her sayfanın (dashboard ve kongre hariç) tam bir özeti var; tekrar yok", () => {
    // Kongre dashboard'a girmez — KARARLAR §5.24 (n).
    const menu = ANA_MENU.map((m) => m.href).filter((h) => h !== "/dashboard" && h !== "/congress");
    expect([...OZET_SIRASI].sort()).toEqual([...menu].sort());
    expect(new Set(OZET_SIRASI).size).toBe(OZET_SIRASI.length);
  });

  it("yönetici hepsini görür; operasyon yalnız yöneticinin sayfalarını görmez; sıra korunur", () => {
    expect(gorunurOzetler("YONETICI")).toEqual([...OZET_SIRASI]);
    const operasyon = gorunurOzetler("OPERASYON");
    expect(operasyon.filter((s) => YALNIZ_YONETICI.has(s))).toEqual([]);
    expect(operasyon).toEqual(OZET_SIRASI.filter((s) => !YALNIZ_YONETICI.has(s)));
    expect(operasyon).toHaveLength(8);
    // Doktorlar ve Bayiler ayrı kutudur, yan yana (X-8-10).
    expect(operasyon.slice(operasyon.indexOf("/doctors"), operasyon.indexOf("/doctors") + 2)).toEqual(["/doctors", "/dealers"]);
  });
});
