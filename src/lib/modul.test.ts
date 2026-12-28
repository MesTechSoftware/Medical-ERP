import { describe, expect, it } from "vitest";

import { modulAcikMi } from "@/lib/modul";
import { policy } from "@/lib/policy";

// `modulAcikMi(kod)` — KABUL_KRITERLERI §1.3-1, K-6-1.

describe("modulAcikMi", () => {
  it("kongre modülü kapalı teslim edilir (K-6-1, KARARLAR §5.24 (g) revizyonu)", () => {
    expect(modulAcikMi("congress")).toBe(false);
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
