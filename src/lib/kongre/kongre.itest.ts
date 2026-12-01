import Decimal from "decimal.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/db";
import type { EtkinlikVerisi, KatilimVerisi } from "@/lib/kongre/form";
import { destekSayilari, etkinlikAc, etkinlikGuncelle, katilimEkle, katilimIptal, type KongreAktoru } from "@/lib/kongre/kongre";
import { doktorBazliSayilar, etkinlikDetayi, etkinlikListesi } from "@/lib/kongre/sorgu";
import { BOS_SUZGEC } from "@/lib/kongre/suzgec";
import { gunCoz, gunMetni } from "@/lib/kongre/kural";
import { yeniDoktorVerisi } from "../../../test/integration/referans";

// Kongre kütüğü — KABUL_KRITERLERI K-6-2 … K-6-9 (KARARLAR §5.24).

const h = vi.hoisted(() => ({ modulAcik: true, oturum: { user: { id: "", role: "YONETICI" as string } } }));
vi.mock("@/lib/modul", () => ({ modulAcikMi: () => h.modulAcik }));
vi.mock("@/lib/session", () => ({ requireSession: async () => h.oturum }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: () => {},
}));
const { katilimEkleAction, etkinlikAcAction } = await import("@/app/(admin)/congress/actions");

let yonetici: KongreAktoru;
let operasyon: KongreAktoru;
let no = 0;

beforeEach(async () => {
  no += 1;
  h.modulAcik = true;
  const y = await prisma.user.create({ data: { name: "Yönetici", email: `ky${no}@medikal.local`, passwordHash: "x", role: "YONETICI" } });
  const o = await prisma.user.create({ data: { name: "Operasyon", email: `ko${no}@medikal.local`, passwordHash: "x", role: "OPERASYON" } });
  yonetici = { id: y.id, role: "YONETICI" };
  operasyon = { id: o.id, role: "OPERASYON" };
  h.oturum = { user: { id: y.id, role: "YONETICI" } };
});

async function etkinlik(o: { baslangic: string; yurtDisi?: boolean; kontenjan?: number | null; bildirim?: string | null }) {
  no += 1;
  return prisma.congress.create({
    data: {
      name: `Kongre ${no}`,
      startDate: gunCoz(o.baslangic)!,
      endDate: gunCoz(o.baslangic)!,
      location: "İstanbul",
      isAbroad: o.yurtDisi ?? false,
      quota: o.kontenjan ?? null,
      notificationDate: o.bildirim ? gunCoz(o.bildirim) : null,
      createdById: yonetici.id,
    },
  });
}

const doktor = (ek: { accountClass?: "DOKTOR" | "BAYI"; status?: "AKTIF" | "PASIF" } = {}) =>
  prisma.doctor.create({ data: { ...yeniDoktorVerisi(`Dr. K${(no += 1)}`), ...ek } });

const veri = (doctorId: string, ek: Partial<KatilimVerisi> = {}): KatilimVerisi => ({
  doctorId,
  registrationFee: new Decimal("1000"),
  accommodationFee: new Decimal("500.50"),
  transportFee: new Decimal("0"),
  reason: "Bilimsel program",
  specialtyDeclared: true,
  asimGerekcesi: "",
  ...ek,
});

const ekle = (congressId: string, v: KatilimVerisi, a: KongreAktoru) => prisma.$transaction((tx) => katilimEkle(congressId, v, a, tx));
const kodlar = (r: { bildirimler: { kural_kodu: string }[] }) => r.bildirimler.map((b) => b.kural_kodu);

/** Doktora o yılın iki desteğini verir (yurt içi ya da yurt dışı). */
async function ikiDestek(doctorId: string, yurtDisi = false) {
  for (const gun of ["2026-03-10", "2026-06-10"]) {
    const c = await etkinlik({ baslangic: gun, yurtDisi });
    expect((await ekle(c.id, veri(doctorId), yonetici)).durum).toBe("BASARILI");
  }
}

describe("katılımcı (K-6-2)", () => {
  it("yalnız aktif DOKTOR: bayi ve pasif cari reddedilir; beyan olmadan kayıt yok", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const bayi = await doktor({ accountClass: "BAYI" });
    const pasif = await doktor({ status: "PASIF" });
    const d = await doktor();
    expect(kodlar(await ekle(c.id, veri(bayi.id), yonetici))).toEqual(["KONGRE_YALNIZ_DOKTOR"]);
    expect(kodlar(await ekle(c.id, veri(pasif.id), yonetici))).toEqual(["DOKTOR_PASIF"]);
    expect(kodlar(await ekle(c.id, veri(d.id, { specialtyDeclared: false }), yonetici))).toEqual(["KONGRE_UZMANLIK_BEYANI"]);
    expect(await prisma.congressAttendance.count()).toBe(0);
    // Veritabanı da beyansız satırı kabul etmez.
    await expect(
      prisma.congressAttendance.create({
        data: { congressId: c.id, doctorId: d.id, registrationFee: 0, accommodationFee: 0, transportFee: 0, reason: "x", specialtyDeclared: false, createdById: yonetici.id },
      })
    ).rejects.toThrow();
  });

  it("action formu: beyan kutusu işaretsizse ve gerekçe boşsa alan hatası; hiçbir şey yazılmaz", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const d = await doktor();
    const fd = new FormData();
    fd.set("doctorId", d.id);
    fd.set("registrationFee", "abc");
    const r = await katilimEkleAction(c.id, null, fd);
    expect(r.durum).toBe("ENGELLENDI");
    expect(kodlar(r).sort()).toEqual(["GECERSIZ_TUTAR", "GEREKCE_ZORUNLU", "KONGRE_UZMANLIK_BEYANI"].sort());
    expect(await prisma.congressAttendance.count()).toBe(0);
  });
});

describe("destek sayıları (K-6-3)", () => {
  it("etkinliğin başlangıç yılına göre sayar; iptal edilmiş ve başka yılın katılımı sayılmaz; yurt dışı ayrıca", async () => {
    const d = await doktor();
    const a = await etkinlik({ baslangic: "2026-01-01", yurtDisi: true });
    const b = await etkinlik({ baslangic: "2026-12-31" });
    const onceki = await etkinlik({ baslangic: "2025-12-31", yurtDisi: true });
    const sonraki = await etkinlik({ baslangic: "2027-01-01" });
    for (const c of [a, b, onceki, sonraki]) await ekle(c.id, veri(d.id), yonetici);
    expect(await destekSayilari(d.id, 2026, prisma)).toEqual({ yillik: 2, yurtdisi: 1 });
    const kA = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: a.id } });
    await prisma.$transaction((tx) => katilimIptal(kA.id, a.id, "Katılmadı", yonetici, tx));
    expect(await destekSayilari(d.id, 2026, prisma)).toEqual({ yillik: 1, yurtdisi: 0 });
    expect(await destekSayilari(d.id, 2027, prisma)).toEqual({ yillik: 1, yurtdisi: 0 });
  });
});

describe("sınırlar (K-6-4) — onay bloğu açılmaz (§5.24 (j))", () => {
  it("3. yıllık destek: OPERASYON engellenir; YONETICI gerekçesiz diyalog, gerekçeyle kaydeder — gerekçe satırda ve denetimde", async () => {
    const d = await doktor();
    await ikiDestek(d.id);
    const ucuncu = await etkinlik({ baslangic: "2026-09-10" });

    const op = await ekle(ucuncu.id, veri(d.id), operasyon);
    expect(op.durum).toBe("ENGELLENDI");
    expect(op.bildirimler).toEqual([
      { kademe: "SERT", kural_kodu: "KONGRE_YILLIK_LIMIT", parametreler: { yil: 2026, sayi: 2, sinir: 2, yoneticiGerekir: 1 } },
    ]);
    const gerekcesiz = await ekle(ucuncu.id, veri(d.id), yonetici);
    expect(gerekcesiz.durum).toBe("ONAY_GEREKLI");
    expect(await prisma.congressAttendance.count({ where: { congressId: ucuncu.id } })).toBe(0);

    const kabul = await ekle(ucuncu.id, veri(d.id, { asimGerekcesi: "Sunum yapacak konuşmacı" }), yonetici);
    expect(kabul.durum).toBe("BASARILI_UYARILI");
    expect(kodlar(kabul)).toEqual(["KONGRE_YILLIK_LIMIT"]);
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: ucuncu.id } });
    expect(k.limitOverrideReason).toBe("Sunum yapacak konuşmacı");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_ATTENDANCE_CREATE", entityId: ucuncu.id } });
    expect(log.module).toBe("KONGRE");
    expect(log.reason).toBe("Sunum yapacak konuşmacı");
    expect(JSON.parse(log.afterData!)).toMatchObject({ limitOverrideReason: "Sunum yapacak konuşmacı", asilanSinirlar: ["KONGRE_YILLIK_LIMIT"] });
    expect(await prisma.approvalBlock.count()).toBe(0);
  });

  it("yurt dışı: iki yurt dışı desteği olan doktorun üçüncü yurt dışı kaydı yurt dışı sınırını da aşar; yurt içi etkinlikte yalnız yıllık", async () => {
    const d = await doktor();
    await ikiDestek(d.id, true);
    const disi = await etkinlik({ baslangic: "2026-10-10", yurtDisi: true });
    const ici = await etkinlik({ baslangic: "2026-10-11" });
    expect(kodlar(await ekle(disi.id, veri(d.id), operasyon))).toEqual(["KONGRE_YILLIK_LIMIT", "KONGRE_YURTDISI_LIMIT"]);
    expect(kodlar(await ekle(ici.id, veri(d.id), operasyon))).toEqual(["KONGRE_YILLIK_LIMIT"]);
  });

  it("kontenjan: dolu etkinlikte OPERASYON engellenir, YONETICI gerekçeyle geçer; iptal kontenjanı açar", async () => {
    const c = await etkinlik({ baslangic: "2026-11-10", kontenjan: 1 });
    const [a, b] = [await doktor(), await doktor()];
    await ekle(c.id, veri(a.id), operasyon);
    expect(kodlar(await ekle(c.id, veri(b.id), operasyon))).toEqual(["KONGRE_KONTENJAN"]);
    const kA = await prisma.congressAttendance.findFirstOrThrow({ where: { doctorId: a.id } });
    await prisma.$transaction((tx) => katilimIptal(kA.id, c.id, "Vazgeçti", operasyon, tx));
    expect((await ekle(c.id, veri(b.id), operasyon)).durum).toBe("BASARILI");
  });
});

describe("düzenleme sınırı aşamaz (K-6-4) — yıl ya da yurt dışı değişince aktif katılımcılar yeniden denetlenir", () => {
  const duzenle = (c: { id: string; name: string; startDate: Date; endDate: Date; location: string; isAbroad: boolean; quota: number | null }, ek: Partial<EtkinlikVerisi>, a: KongreAktoru, gerekce = "") =>
    prisma.$transaction((tx) =>
      etkinlikGuncelle(
        c.id,
        { name: c.name, startDate: c.startDate, endDate: c.endDate, location: c.location, isAbroad: c.isAbroad, specialty: null, quota: c.quota, notificationDate: null, notificationRef: null, ...ek },
        a,
        tx,
        gerekce
      )
    );

  it("yıl değişince 3. yıllık destek olur: OPERASYON engellenir, YONETICI gerekçesiz diyalog, gerekçeyle kaydeder — gerekçe satırda ve denetimde", async () => {
    const d = await doktor();
    await ikiDestek(d.id);
    const c = await etkinlik({ baslangic: "2027-02-10" });
    expect((await ekle(c.id, veri(d.id), operasyon)).durum).toBe("BASARILI");
    const yeniTarih = { startDate: gunCoz("2026-11-10")!, endDate: gunCoz("2026-11-10")! };

    const op = await duzenle(c, yeniTarih, operasyon);
    expect(op.durum).toBe("ENGELLENDI");
    expect(op.bildirimler).toEqual([
      { kademe: "SERT", kural_kodu: "KONGRE_YILLIK_LIMIT", parametreler: { yil: 2026, sayi: 2, sinir: 2, yoneticiGerekir: 1 } },
    ]);
    expect((await duzenle(c, yeniTarih, yonetici)).durum).toBe("ONAY_GEREKLI");
    expect(gunMetni((await prisma.congress.findUniqueOrThrow({ where: { id: c.id } })).startDate)).toBe("2027-02-10");

    const kabul = await duzenle(c, yeniTarih, yonetici, "Tarih organizatörce öne alındı");
    expect(kabul.durum).toBe("BASARILI_UYARILI");
    expect(gunMetni((await prisma.congress.findUniqueOrThrow({ where: { id: c.id } })).startDate)).toBe("2026-11-10");
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id } });
    expect(k.limitOverrideReason).toBe("Tarih organizatörce öne alındı");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_UPDATE", entityId: c.id } });
    expect(log.reason).toBe("Tarih organizatörce öne alındı");
    expect(JSON.parse(log.afterData!)).toMatchObject({ asilanSinirlar: ["KONGRE_YILLIK_LIMIT"], asanKatilimlar: [k.id] });
  });

  it("yurt dışına alma 3. yurt dışı desteği olursa engellenir; aynı yılda yıllık sınır yeniden sayılmaz; iptal edilmiş katılım denetlenmez", async () => {
    const d = await doktor();
    await ikiDestek(d.id, true);
    // Yıllık sınır kayıtta gerekçeyle aşılmıştı; yurt dışına almak yalnız yurt dışı sınırını aşar.
    const c = await etkinlik({ baslangic: "2026-10-10" });
    expect((await ekle(c.id, veri(d.id, { asimGerekcesi: "Konuşmacı" }), yonetici)).durum).toBe("BASARILI_UYARILI");
    expect(kodlar(await duzenle(c, { isAbroad: true }, operasyon))).toEqual(["KONGRE_YURTDISI_LIMIT"]);
    // Sınırla ilgisiz düzenleme (ad, kontenjan) engellenmez.
    expect((await duzenle(c, { name: "Yeni ad", quota: 1 }, operasyon)).durum).toBe("BASARILI");
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id } });
    await prisma.$transaction((tx) => katilimIptal(k.id, c.id, "Gitmedi", yonetici, tx));
    expect((await duzenle(c, { isAbroad: true }, operasyon)).durum).toBe("BASARILI");
  });
});

describe("tek aktif kayıt ve iptal (K-6-5)", () => {
  it("aynı etkinlikte ikinci aktif kayıt reddedilir (serviste ve veritabanında); iptalden sonra yeniden kayıt açılır", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const d = await doktor();
    await ekle(c.id, veri(d.id), yonetici);
    expect(kodlar(await ekle(c.id, veri(d.id), yonetici))).toEqual(["KONGRE_AYNI_DOKTOR"]);
    await expect(
      prisma.congressAttendance.create({
        data: { congressId: c.id, doctorId: d.id, registrationFee: 0, accommodationFee: 0, transportFee: 0, reason: "x", specialtyDeclared: true, createdById: yonetici.id },
      })
    ).rejects.toMatchObject({ code: "P2002" });
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id } });
    expect(kodlar(await prisma.$transaction((tx) => katilimIptal(k.id, c.id, "", yonetici, tx)))).toEqual(["GEREKCE_ZORUNLU"]);
    expect((await prisma.$transaction((tx) => katilimIptal(k.id, c.id, "Yanlış doktor", yonetici, tx))).durum).toBe("BASARILI");
    expect(kodlar(await prisma.$transaction((tx) => katilimIptal(k.id, c.id, "Tekrar", yonetici, tx)))).toEqual(["KONGRE_KATILIM_ZATEN_IPTAL"]);
    expect((await ekle(c.id, veri(d.id), yonetici)).durum).toBe("BASARILI");
    // Silme yok: iki satır kalır, biri iptal.
    expect(await prisma.congressAttendance.count({ where: { congressId: c.id } })).toBe(2);
    const iptal = await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_ATTENDANCE_CANCEL" } });
    expect([iptal.actionType, iptal.reason]).toEqual(["GUNCELLEME", "Yanlış doktor"]);
  });

  it("başka etkinliğin kimliğiyle gelen iptal bulunamadı döner; katılım iptal edilmez", async () => {
    const [c, baska] = [await etkinlik({ baslangic: "2026-12-10" }), await etkinlik({ baslangic: "2026-12-11" })];
    const d = await doktor();
    await ekle(c.id, veri(d.id), yonetici);
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id } });
    expect(kodlar(await prisma.$transaction((tx) => katilimIptal(k.id, baska.id, "Yanlış sayfa", yonetici, tx)))).toEqual(["KONGRE_KATILIM_BULUNAMADI"]);
    expect((await prisma.congressAttendance.findUniqueOrThrow({ where: { id: k.id } })).cancelledAt).toBeNull();
  });
});

describe("bildirim rozeti ve liste (K-6-6)", () => {
  it("'bildirimi eksik' süzgeci boş ve 15 günden geç bildirimi verir; tam 15 gün süzgece girmez", async () => {
    const bos = await etkinlik({ baslangic: "2026-12-20", bildirim: null });
    const gec = await etkinlik({ baslangic: "2026-12-20", bildirim: "2026-12-06" });
    const tam = await etkinlik({ baslangic: "2026-12-20", bildirim: "2026-12-05" });
    const l = await etkinlikListesi({ ...BOS_SUZGEC, bildirim: "eksik" }, { skip: 0, take: 50 });
    expect(l.satirlar.map((s) => s.id).sort()).toEqual([bos.id, gec.id].sort());
    const tum = await etkinlikListesi(BOS_SUZGEC, { skip: 0, take: 50 });
    expect(Object.fromEntries(tum.satirlar.map((s) => [s.id, s.bildirim]))).toEqual({ [bos.id]: "girilmedi", [gec.id]: "gec", [tam.id]: null });
  });

  it("liste ve detay: aktif katılımcı ve masraf toplamı iptal edilmişi saymaz", async () => {
    const c = await etkinlik({ baslangic: "2026-12-20", kontenjan: 5 });
    const [a, b] = [await doktor(), await doktor()];
    await ekle(c.id, veri(a.id), yonetici);
    await ekle(c.id, veri(b.id, { transportFee: new Decimal("99.50") }), yonetici);
    const kA = await prisma.congressAttendance.findFirstOrThrow({ where: { doctorId: a.id } });
    await prisma.$transaction((tx) => katilimIptal(kA.id, c.id, "Gitmedi", yonetici, tx));
    const satir = (await etkinlikListesi(BOS_SUZGEC, { skip: 0, take: 50 })).satirlar.find((s) => s.id === c.id)!;
    expect([satir.aktifKatilimci, satir.toplamMasraf.toFixed(2)]).toEqual([1, "1600.00"]);
    const detay = (await etkinlikDetayi(c.id))!;
    expect([detay.aktifKatilimci, detay.toplamMasraf.toFixed(2)]).toEqual([1, "1600.00"]);
    expect(detay.katilimcilar.map((k) => [k.toplam.toFixed(2), k.iptal?.gerekce ?? null])).toEqual([
      ["1600.00", null],
      ["1500.50", "Gitmedi"],
    ]);
  });
});

describe("denetim kaydı aynı transaction'da (K-6-7)", () => {
  it("denetim kaydı yazılamazsa katılım da yazılmaz", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const d = await doktor();
    // Var olmayan aktör: denetim kaydının FK'si düşer, transaction geri alınır.
    await expect(ekle(c.id, veri(d.id), { id: "yok-aktor", role: "YONETICI" })).rejects.toThrow();
    expect(await prisma.congressAttendance.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: "CONGRESS_ATTENDANCE_CREATE" } })).toBe(0);
  });

  it("etkinlik açma denetimle birlikte yazılır; denetim düşerse etkinlik de yok", async () => {
    const v = { name: "X", startDate: gunCoz("2026-12-01")!, endDate: gunCoz("2026-12-02")!, location: "Ankara", isAbroad: false, specialty: null, quota: null, notificationDate: null, notificationRef: null };
    await expect(prisma.$transaction((tx) => etkinlikAc(v, { id: "yok-aktor", role: "YONETICI" }, tx))).rejects.toThrow();
    expect(await prisma.congress.count()).toBe(0);
    const id = await prisma.$transaction((tx) => etkinlikAc(v, yonetici, tx));
    expect((await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_CREATE", entityId: id } })).module).toBe("KONGRE");
  });
});

describe("erişim (K-6-8)", () => {
  const form = () => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ name: "X", startDate: "2026-12-01", endDate: "2026-12-01", location: "Y", isAbroad: "0" })) fd.set(k, v);
    return fd;
  };

  it("modül kapalıyken action fail-closed: bulunamadı, hiçbir şey yazılmaz", async () => {
    h.modulAcik = false;
    await expect(etkinlikAcAction(null, form())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await prisma.congress.count()).toBe(0);
  });

  it("SATICI erişemez: bulunamadı; OPERASYON açabilir", async () => {
    const s = await prisma.user.create({ data: { name: "Satıcı", email: `ks${no}@medikal.local`, passwordHash: "x", role: "SATICI" } });
    h.oturum = { user: { id: s.id, role: "SATICI" } };
    await expect(etkinlikAcAction(null, form())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await prisma.congress.count()).toBe(0);
    h.oturum = { user: { id: operasyon.id, role: "OPERASYON" } };
    await etkinlikAcAction(null, form());
    expect(await prisma.congress.count()).toBe(1);
  });
});

describe("koruma (K-6-9)", () => {
  it("Doctor tablosunda kongre, bütçe ya da teşvik kolonu yoktur", async () => {
    const kolonlar = await prisma.$queryRaw<{ kolon: string }[]>`
      SELECT lower(column_name) AS kolon FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Doctor'`;
    expect(kolonlar.length).toBeGreaterThan(0);
    const yasak = kolonlar.map((k) => k.kolon).filter((k) => /congress|kongre|budget|butce|tesvik|incentive|kazanim|earn|lot/.test(k));
    expect(yasak).toEqual([]);
  });

  it("doktor bazlı görünüm yalnız sayıları okur — tutar alanı yoktur", async () => {
    const d = await doktor();
    await ikiDestek(d.id, true);
    const r = await doktorBazliSayilar(2026, { skip: 0, take: 50 });
    expect(r.toplam).toBe(1);
    expect(Object.keys(r.satirlar[0]).sort()).toEqual(["clinic", "doctorId", "fullName", "yillik", "yurtdisi"]);
    expect(r.satirlar[0]).toMatchObject({ doctorId: d.id, yillik: 2, yurtdisi: 2 });
  });
});
