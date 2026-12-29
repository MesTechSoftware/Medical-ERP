import { describe, expect, it } from "vitest";

import { modulAcikMi } from "@/lib/modul";
import { policy } from "@/lib/policy";

// `modulAcikMi(kod)` — KABUL_KRITERLERI §1.3-1, K-6-1.

describe("modulAcikMi", () => {
  it("kongre modülü açık teslim edilir (K-6-1, KARARLAR §5.24 (g))", () => {
    expect(modulAcikMi("congress")).toBe(true);
  });

  it("cari takibi kapalı teslim edilir (X-11-3, KARARLAR §5.26)", () => {
    expect(modulAcikMi("receivables")).toBe(false);
  });

  it("değeri policy.modules'tan okur (§1.3-1)", () => {
    for (const kod of Object.keys(policy.modules) as (keyof typeof policy.modules)[]) {
      expect(modulAcikMi(kod)).toBe(policy.modules[kod]);
    }
  });

  // Değer kurulum düzeyindedir (§1.3 §(5)): ortam değişkeni modülü ne açar ne kapatır — iki yönde de denenir.
  it.each(["true", "false"])("ortam değişkeni modülün değerini değiştiremez: %s (§1.3-1)", (deger) => {
    process.env.MODULE_CONGRESS = deger;
    process.env.MODUL_KONGRE = deger;
    try {
      expect(modulAcikMi("congress")).toBe(policy.modules.congress);
    } finally {
      delete process.env.MODULE_CONGRESS;
      delete process.env.MODUL_KONGRE;
    }
  });
});
