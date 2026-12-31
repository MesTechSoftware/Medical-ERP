import { describe, expect, it } from "vitest";

import type { Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { kapsamliDoktorlariGetir } from "@/lib/doctor";
import { getSellerReports } from "@/lib/reports-service";
import { siparisAc } from "@/lib/siparis-giris";

// A-4 (Aşama 1): kataloğa girmemiş bir rol "satıcı değil" sayılıp her şeyi göremez; hata verir (D-2-6).
const YABANCI = "MUSAVIR" as Role;
const kullanici = { id: "x", role: YABANCI };

describe("tanınmayan rol fail-closed (D-2-6)", () => {
  it("kapsamliDoktorlariGetir", () => {
    expect(() => kapsamliDoktorlariGetir(kullanici)).toThrow(/Tanınmayan rol/);
  });

  it("getSellerReports", async () => {
    await expect(getSellerReports(kullanici, { baslangic: new Date(0), bitis: new Date() })).rejects.toThrow(/Tanınmayan rol/);
  });

  it("siparisAc", async () => {
    await expect(
      prisma.$transaction((tx) =>
        siparisAc(tx, { doktorId: "yok", satirlar: [{ productId: "yok", quantity: 1 }], gerekce: null, yapan: { id: "x", rol: YABANCI as never } })
      )
    ).rejects.toThrow(/Tanınmayan rol/);
  });
});
