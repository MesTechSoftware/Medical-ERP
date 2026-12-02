import { describe, expect, it } from "vitest";

import { BOS_SUZGEC, bosDurum, etkinSuzgecler, kongreAdresi, suzgecCoz } from "./suzgec";

// Kongreler ekranının süzgeci — KABUL_KRITERLERI K-6-6 (bildirim süzgeci yok), K-6-10 (Durum süzgeci).

describe("Durum süzgeci (K-6-10)", () => {
  it("?durum=yaklasan|devam|tamamlandi çözülür; geçersiz değer yok sayılır", () => {
    expect(suzgecCoz({ durum: "yaklasan" }).suzgec.durum).toBe("yaklasan");
    expect(suzgecCoz({ durum: "devam" }).suzgec.durum).toBe("devam");
    expect(suzgecCoz({ durum: "tamamlandi" }).suzgec.durum).toBe("tamamlandi");
    expect(suzgecCoz({ durum: "iptal" }).suzgec.durum).toBeNull();
  });

  it("adres, etiket ve boş durum durumu izler; doktor görünümünde durum yoktur", () => {
    const s = { ...BOS_SUZGEC, durum: "tamamlandi" as const, yurt: "disi" as const };
    expect(kongreAdresi(s)).toBe("/congress?yurt=disi&durum=tamamlandi");
    expect(etkinSuzgecler(s).map((e) => [e.etiket, e.kaldirAdresi])).toEqual([
      ["Yurt dışı", "/congress?durum=tamamlandi"],
      ["Durum: Tamamlandı", "/congress?yurt=disi"],
    ]);
    expect(bosDurum({ ...BOS_SUZGEC, durum: "devam" })).toBe("suzgecli");
    expect(suzgecCoz({ gorunum: "doktor", durum: "devam" }).suzgec.durum).toBeNull();
  });
});

describe("bildirim süzgeci yok (K-6-6)", () => {
  it("eski ?bildirim=eksik adresi yok sayılır ve adrese yazılmaz", () => {
    expect(suzgecCoz({ bildirim: "eksik" }).suzgec).toEqual(BOS_SUZGEC);
    expect(kongreAdresi(suzgecCoz({ bildirim: "eksik", yurt: "ici" }).suzgec)).toBe("/congress?yurt=ici");
  });
});
