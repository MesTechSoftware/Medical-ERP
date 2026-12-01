import { describe, expect, it } from "vitest";

import { AUDIT_ACTION_LABELS, MODUL_ETIKETI } from "@/lib/denetim/olaylar";
import { OZET_FIILLERI, varlikEtiketi } from "@/lib/denetim/ozet";
import { KURAL_METNI } from "@/lib/sozluk";
import { KURAL_KODLARI } from "@/lib/sonuc";

// Kongre adlandırması — KABUL_KRITERLERI K-6-13 (KARARLAR §5.25 (k)): "Kongre"; "Bilimsel toplantı" ve "Etkinlik" geçmez.

const ESKI_AD = /bilimsel|toplantı|etkinlik/i;
const kongreKodlari = KURAL_KODLARI.filter((k) => k.startsWith("KONGRE_"));

describe("kongre sonuç metinleri", () => {
  it("bütün KONGRE_* metinleri 'kongre' der; eski ad geçmez", () => {
    expect(kongreKodlari.length).toBeGreaterThan(0);
    for (const k of kongreKodlari) {
      const m = KURAL_METNI[k]({ kontenjan: 3 });
      expect(m, k).toMatch(/kongre/i);
      expect(m, k).not.toMatch(ESKI_AD);
    }
  });

  it("yıllık / yurt dışı sınır ve uzmanlık beyanı kodları yoktur (§5.25 (l))", () => {
    expect(kongreKodlari).not.toContain("KONGRE_YILLIK_LIMIT");
    expect(kongreKodlari).not.toContain("KONGRE_YURTDISI_LIMIT");
    expect(kongreKodlari).not.toContain("KONGRE_UZMANLIK_BEYANI");
  });
});

describe("denetim kaydının kongre etiketleri", () => {
  it("olay, modül ve varlık etiketleri 'Kongre' der", () => {
    const olaylar = ["CONGRESS_CREATE", "CONGRESS_UPDATE", "CONGRESS_ATTENDANCE_CREATE", "CONGRESS_ATTENDANCE_CANCEL"] as const;
    for (const o of olaylar) {
      expect(AUDIT_ACTION_LABELS[o], o).toMatch(/^Kongre /);
      const fiil = OZET_FIILLERI[o];
      expect(typeof fiil === "string" ? fiil : fiil({}), o).not.toMatch(ESKI_AD);
    }
    expect(MODUL_ETIKETI.KONGRE).toBe("Kongre");
    expect(varlikEtiketi("Congress")).toBe("Kongre");
  });
});
