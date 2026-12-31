import { beforeEach, describe, expect, it, vi } from "vitest";

import { xlsxKitap } from "@/lib/disa-aktarim-yazici";
import { prisma } from "@/lib/db";
import { aktiviteAkisi } from "@/lib/aktivite";
import { ISLEM_SINIFI, type AuditAction } from "@/lib/denetim/olaylar";
import { riskBilgileri, vadesiGecmisUyarisi } from "@/lib/doctor-cari";
import { doktorListesi, doktorPaneli, saticiDoktorPaneli } from "@/lib/doktor-listesi/sorgu";
import { BOS_SUZGEC } from "@/lib/doktor-listesi/suzgec";
import { getSellerReports } from "@/lib/reports-service";
import { seritKutulari } from "@/lib/sayfa-ozetleri";
import { referansVeri, yeniDoktorVerisi } from "../../test/integration/referans";

// X-11-3…X-11-7 — cari takibi modülü KAPALI (teslim hâli, KARARLAR §5.26). Modül taklit edilmez: değer `policy.ts`'ten
// okunur. Sevkiyat ve iadenin cari hareket yazmayı sürdürdüğünü `sevkiyat.itest.ts` ve `iade.itest.ts` aynı hâlde sınar.

const h = vi.hoisted(() => ({ id: "" }));
const oturum = async () => ({ user: { id: h.id, role: "YONETICI" } });
vi.mock("@/lib/session", () => ({ requireAdmin: oturum, requireStaff: oturum }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { recordCollection, cancelCollection, changeDueDate } = await import("@/app/(admin)/collections/actions");
const { addVadeFarki, createCari, reverseLedgerEntry, updateCari } = await import("@/app/(admin)/doctors/actions");
const { disaAktar } = await import("@/app/(admin)/exports/actions");
const { iceAktar, sablonIndir } = await import("@/app/(admin)/imports/actions");

let s: Awaited<ReturnType<typeof seed>>;
/** Limiti aşılmış, vadesi geçmiş borçlu cari: modül açık olsaydı bütün uyarılar çıkardı. */
async function seed() {
  const ref = await referansVeri();
  const y = await prisma.user.create({ data: { name: "Y", email: "y@medikal.local", passwordHash: "x", role: "YONETICI" } });
  h.id = y.id;
  const satici = await prisma.user.create({ data: { name: "S", email: "s@medikal.local", passwordHash: "x", role: "SATICI" } });
  const doktor = await prisma.doctor.create({ data: { ...yeniDoktorVerisi("Dr. Borçlu"), creditLimit: "100", ownerSellerId: satici.id } });
  const hareket = await prisma.ledgerEntry.create({
    data: { doctorId: doktor.id, type: "ACILIS", direction: "BORC", amount: "500", documentNo: "ACL-1", dueDate: new Date("2026-01-01T00:00:00Z"), createdById: y.id },
  });
  return { ...ref, y, satici, doktor, hareket };
}
beforeEach(async () => {
  s = await seed();
});

const form = (v: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, x] of Object.entries(v)) fd.set(k, x);
  return fd;
};
const BULUNAMADI = /NEXT_HTTP_ERROR_FALLBACK;404/;
const cariAlanlari = { fullName: "Dr. Borçlu", clinic: "Klinik", region: "Kadıköy", phone: "0532 111 22 33", partyType: "TUZEL_KISI" };

describe("işlemler (X-11-3)", () => {
  it("tahsilat, iptal, vade değişikliği, vade farkı ve ters kayıt bulunamadı döner; hiçbir şey yazılmaz", async () => {
    const yontem = await prisma.paymentMethod.create({ data: { name: "Nakit K", type: "NAKIT" } });
    const cagrilar = [
      () => recordCollection(null, form({ doctorId: s.doktor.id, amount: "10", paymentMethodId: yontem.id })),
      () => cancelCollection(null, form({ paymentId: "x", reason: "Yanlış" })),
      () => changeDueDate(null, form({ ledgerEntryId: s.hareket.id, newDueDate: "2027-01-01", reason: "Erteleme" })),
      () => addVadeFarki(s.doktor.id, null, form({ amount: "10", dueDate: "2027-01-01", reason: "Gecikme" })),
      () => reverseLedgerEntry(s.hareket.id, null, form({ reason: "Yanlış" })),
    ];
    for (const cagir of cagrilar) await expect(cagir()).rejects.toThrow(BULUNAMADI);
    expect(await prisma.doctorPayment.count()).toBe(0);
    expect(await prisma.ledgerEntry.findMany()).toEqual([s.hareket]);
    expect(await prisma.auditLog.count()).toBe(0);
  });
});

describe("okumalar ve uyarılar (X-11-4, X-11-5)", () => {
  it("limit aşımı ve vadesi geçmiş borç uyarısı çıkmaz", async () => {
    expect(await riskBilgileri(s.doktor.id)).toEqual([]);
    expect(await vadesiGecmisUyarisi(s.doktor.id)).toBeNull();
  });

  it("cari listesi ve panelleri bakiye, risk ve cari hareket taşımaz", async () => {
    const { satirlar } = await doktorListesi(BOS_SUZGEC, { skip: 0, take: 10 }, {});
    expect(satirlar.map((d) => d.risk)).toEqual([null]);
    expect(await doktorPaneli(s.doktor.id)).toMatchObject({ risk: null, vadeUyarisi: null, hareketler: [] });
    expect(await saticiDoktorPaneli(s.doktor.id, {}, s.satici.id)).toMatchObject({ risk: null, vadeUyarisi: null });
  });

  it("satıcı raporu tahsilat okumaz; sayfa şeridinde Tahsilatlar yoktur", async () => {
    const donem = { baslangic: new Date("2026-01-01T00:00:00Z"), bitis: new Date("2027-01-01T00:00:00Z") };
    expect((await getSellerReports({ id: s.y.id, role: "YONETICI" }, donem)).map((r) => r.tahsilat)).toEqual([null]);
    const kutular = await seritKutulari("YONETICI", { aralik: donem, an: new Date(), stoklar: [] }, { yol: "/dashboard", kullaniciId: null });
    expect(kutular.map((k) => k.sayfa)).not.toContain("/collections");
  });

  it("dashboard akışında cari takibi olayları yoktur; denetim kaydı durur", async () => {
    const kayit = (action: AuditAction) => ({
      actorId: s.y.id,
      action,
      actionType: ISLEM_SINIFI[action].tur,
      module: ISLEM_SINIFI[action].modul,
      entityType: "Product",
    });
    await prisma.auditLog.createMany({
      data: (["COLLECTION_CREATE", "COLLECTION_CANCEL", "DUE_DATE_CHANGE", "LATE_FEE_CREATE", "LEDGER_REVERSAL", "PRODUCT_CREATE"] as const).map(kayit),
    });
    expect(await aktiviteAkisi("YONETICI", 15)).toHaveLength(1);
    expect(await prisma.auditLog.count()).toBe(6);
  });
});

describe("kredi limiti (X-11-6)", () => {
  it("cari düzeltilince kayıtlı limit değişmez; gönderilen limit yazılmaz, değişiklik sayılmaz", async () => {
    // Başarılı kayıt yönlendirmeyle biter.
    for (const creditLimit of ["", "999", "geçersiz"]) {
      await expect(updateCari(s.doktor.id, null, form({ ...cariAlanlari, creditLimit }))).rejects.toThrow(/NEXT_REDIRECT/);
      const c = await prisma.doctor.findUniqueOrThrow({ where: { id: s.doktor.id } });
      expect([c.region, c.creditLimit?.toFixed(2)]).toEqual(["Kadıköy", "100.00"]);
    }
    const loglar = await prisma.auditLog.findMany({ where: { action: "DOCTOR_UPDATE" } });
    for (const l of loglar) expect(JSON.parse(String(l.afterData)).degisenAlanlar).not.toContain("creditLimit");
  });

  it("yeni cari limitsiz açılır", async () => {
    await expect(createCari(null, form({ ...cariAlanlari, phone: "0532 999 88 77", accountClass: "DOKTOR", creditLimit: "999" }))).rejects.toThrow(/NEXT_REDIRECT/);
    expect((await prisma.doctor.findFirstOrThrow({ where: { phoneNormalized: "+905329998877" } })).creditLimit).toBeNull();
  });
});

describe("aktarımlar (X-11-7)", () => {
  it.each(["CARI_HAREKET", "TAHSILAT"])("adıyla istenen %s dosyası verilmez, kütüğe yazılmaz", async (kod) => {
    const r = await disaAktar(null, form({ kod, bicim: "csv", tumZamanlar: "on" }));
    expect(r).toMatchObject({ durum: "ENGELLENDI", bildirimler: [{ alan: "kod" }] });
    expect(r.dosya).toBeUndefined();
    expect(await prisma.exportLog.count()).toBe(0);
  });

  it("açılış bakiyesi şablonu ve yazımı reddedilir", async () => {
    expect(await sablonIndir("ACILIS_BAKIYESI")).toMatchObject({ durum: "ENGELLENDI", bildirimler: [{ alan: "tur" }] });
    const fd = form({ tur: "ACILIS_BAKIYESI", asama: "yaz" });
    fd.set("dosya", new File(["x"], "a.xlsx"));
    expect(await iceAktar(null, fd)).toMatchObject({ durum: "ENGELLENDI", bildirimler: [{ alan: "tur" }] });
    expect(await prisma.importBatch.count()).toBe(0);
  });

  it("cari dosyasında kredi limiti kolonu tanınmaz", async () => {
    const basliklar = ["Hesap sınıfı", "Ad Soyad / Ünvan", "Klinik", "Bölge", "Telefon", "Kredi limiti"];
    const icerik = xlsxKitap([
      { ad: "Veri", kolonlar: basliklar.map((baslik) => ({ baslik, tip: "metin" as const })), satirlar: [["DOKTOR", "Dr. X", "K", "B", "0532 444 55 66", "10"]] },
    ]);
    const fd = form({ tur: "CARI", asama: "yaz" });
    fd.set("dosya", new File([new Uint8Array(icerik)], "cari.xlsx"));
    const r = await iceAktar(null, fd);
    expect(r.bildirimler).toMatchObject([{ kural_kodu: "ICE_AKTARIM_KOLON_TANINMIYOR", parametreler: { kolon: "Kredi limiti" } }]);
    expect(await prisma.doctor.count()).toBe(1);
  });
});
