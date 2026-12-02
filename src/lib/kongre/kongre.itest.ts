import Decimal from "decimal.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/db";
import type { EtkinlikVerisi, KatilimVerisi } from "@/lib/kongre/form";
import { destekSayilari, etkinlikAc, etkinlikGuncelle, katilimEkle, katilimIptal, type KongreAktoru } from "@/lib/kongre/kongre";
import { doktorBazliOzet, doktorKatilimlari, doktorKongrePaneli, etkinlikDetayi, etkinlikListesi, katilimciSecenekleri, secilenDoktorBilgisi } from "@/lib/kongre/sorgu";
import { BOS_SUZGEC, suzgecCoz } from "@/lib/kongre/suzgec";
import { gunCoz, gunMetni } from "@/lib/kongre/kural";
import { yeniDoktorVerisi } from "../../../test/integration/referans";

// Kongreler — KABUL_KRITERLERI K-6-2 … K-6-9 (KARARLAR §5.24, §5.25).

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
  // `bildirim`: yalnız eski kayıtları taklit eder — uygulama bu kolonu yazmaz ve okumaz (§5.25 (l)).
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
  asimGerekcesi: "",
  ...ek,
});

const ekle = (congressId: string, v: KatilimVerisi, a: KongreAktoru) => prisma.$transaction((tx) => katilimEkle(congressId, v, a, tx));
const kodlar = (r: { bildirimler: { kural_kodu: string }[] }) => r.bildirimler.map((b) => b.kural_kodu);

/** Doktora o yılın iki katılımını verir (yurt içi ya da yurt dışı). */
async function ikiDestek(doctorId: string, yurtDisi = false) {
  for (const gun of ["2026-03-10", "2026-06-10"]) {
    const c = await etkinlik({ baslangic: gun, yurtDisi });
    expect((await ekle(c.id, veri(doctorId), yonetici)).durum).toBe("BASARILI");
  }
}

describe("katılımcı (K-6-2)", () => {
  it("yalnız aktif DOKTOR: bayi ve pasif cari reddedilir", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const bayi = await doktor({ accountClass: "BAYI" });
    const pasif = await doktor({ status: "PASIF" });
    expect(kodlar(await ekle(c.id, veri(bayi.id), yonetici))).toEqual(["KONGRE_YALNIZ_DOKTOR"]);
    expect(kodlar(await ekle(c.id, veri(pasif.id), yonetici))).toEqual(["DOKTOR_PASIF"]);
    expect(await prisma.congressAttendance.count()).toBe(0);
  });

  it("uzmanlık beyanı sorulmaz: katılım beyansız kaydedilir, servis teknik sabit olarak true yazar (§5.25 (l))", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const d = await doktor();
    expect((await ekle(c.id, veri(d.id), yonetici)).durum).toBe("BASARILI");
    expect((await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id } })).specialtyDeclared).toBe(true);
    // Şema değişmedi: kolonun DB CHECK'i durur.
    const e = await doktor();
    await expect(
      prisma.congressAttendance.create({
        data: { congressId: c.id, doctorId: e.id, registrationFee: 0, accommodationFee: 0, transportFee: 0, reason: "x", specialtyDeclared: false, createdById: yonetici.id },
      })
    ).rejects.toThrow();
  });

  it("action formu: beyan alanı olmadan kaydeder; tutar ve gerekçe hataları birlikte döner, hiçbir şey yazılmaz", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const d = await doktor();
    const fd = new FormData();
    fd.set("doctorId", d.id);
    fd.set("registrationFee", "abc");
    const r = await katilimEkleAction(c.id, null, fd);
    expect(r.durum).toBe("ENGELLENDI");
    expect(kodlar(r).sort()).toEqual(["GECERSIZ_TUTAR", "GEREKCE_ZORUNLU"].sort());
    expect(await prisma.congressAttendance.count()).toBe(0);

    const tamam = new FormData();
    tamam.set("doctorId", d.id);
    tamam.set("registrationFee", "100");
    tamam.set("reason", "Konuşmacı");
    expect((await katilimEkleAction(c.id, null, tamam)).durum).toBe("BASARILI");
  });
});

describe("katılım sayıları (K-6-3)", () => {
  it("kongrenin başlangıç yılına göre sayar; iptal edilmiş ve başka yılın katılımı sayılmaz; yurt dışı ayrıca", async () => {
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

describe("yalnız kontenjan (K-6-4) — yıllık / yurt dışı sınır yok (§5.25 (l)); onay bloğu açılmaz", () => {
  it("3. yıllık ve 3. yurt dışı katılım OPERASYON'da bile BASARILI; sınır kodu üretilmez, gerekçe yazılmaz", async () => {
    const d = await doktor();
    await ikiDestek(d.id, true);
    const disi = await etkinlik({ baslangic: "2026-10-10", yurtDisi: true });
    const r = await ekle(disi.id, veri(d.id), operasyon);
    expect([r.durum, r.bildirimler]).toEqual(["BASARILI", []]);
    expect(await destekSayilari(d.id, 2026, prisma)).toEqual({ yillik: 3, yurtdisi: 3 });
    expect((await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: disi.id } })).limitOverrideReason).toBeNull();
    expect(await prisma.approvalBlock.count()).toBe(0);
  });

  it("dolu kontenjan: OPERASYON engellenir; YONETICI gerekçesiz diyalog, gerekçeyle kaydeder — gerekçe satırda ve denetimde", async () => {
    const c = await etkinlik({ baslangic: "2026-11-10", kontenjan: 1 });
    const [a, b] = [await doktor(), await doktor()];
    await ekle(c.id, veri(a.id), operasyon);

    const op = await ekle(c.id, veri(b.id), operasyon);
    expect(op.durum).toBe("ENGELLENDI");
    expect(op.bildirimler).toEqual([{ kademe: "SERT", kural_kodu: "KONGRE_KONTENJAN", parametreler: { kontenjan: 1, yoneticiGerekir: 1 } }]);
    expect((await ekle(c.id, veri(b.id), yonetici)).durum).toBe("ONAY_GEREKLI");
    expect(await prisma.congressAttendance.count({ where: { congressId: c.id } })).toBe(1);

    const kabul = await ekle(c.id, veri(b.id, { asimGerekcesi: "Sunum yapacak konuşmacı" }), yonetici);
    expect([kabul.durum, kodlar(kabul)]).toEqual(["BASARILI_UYARILI", ["KONGRE_KONTENJAN"]]);
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id, doctorId: b.id } });
    expect(k.limitOverrideReason).toBe("Sunum yapacak konuşmacı");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_ATTENDANCE_CREATE", entityId: c.id, reason: { not: null } } });
    expect(log.module).toBe("KONGRE");
    expect(log.reason).toBe("Sunum yapacak konuşmacı");
    expect(JSON.parse(log.afterData!)).toMatchObject({ limitOverrideReason: "Sunum yapacak konuşmacı", asilanSinirlar: ["KONGRE_KONTENJAN"] });
    expect(await prisma.approvalBlock.count()).toBe(0);
  });

  it("iptal kontenjanı açar; kontenjanı boş kongrede sınır yok", async () => {
    const c = await etkinlik({ baslangic: "2026-11-10", kontenjan: 1 });
    const [a, b] = [await doktor(), await doktor()];
    await ekle(c.id, veri(a.id), operasyon);
    expect(kodlar(await ekle(c.id, veri(b.id), operasyon))).toEqual(["KONGRE_KONTENJAN"]);
    const kA = await prisma.congressAttendance.findFirstOrThrow({ where: { doctorId: a.id } });
    await prisma.$transaction((tx) => katilimIptal(kA.id, c.id, "Vazgeçti", operasyon, tx));
    expect((await ekle(c.id, veri(b.id), operasyon)).durum).toBe("BASARILI");
    const sinirsiz = await etkinlik({ baslangic: "2026-11-11" });
    for (const d of [a, b, await doktor()]) expect((await ekle(sinirsiz.id, veri(d.id), operasyon)).durum).toBe("BASARILI");
  });
});

describe("düzenleme (K-6-4) — yıl ya da yurt dışı değişse de sınır denetlenmez", () => {
  const duzenle = (c: { id: string; name: string; startDate: Date; endDate: Date; location: string; isAbroad: boolean; quota: number | null }, ek: Partial<EtkinlikVerisi>, a: KongreAktoru) =>
    prisma.$transaction((tx) =>
      etkinlikGuncelle(c.id, { name: c.name, startDate: c.startDate, endDate: c.endDate, location: c.location, isAbroad: c.isAbroad, specialty: null, quota: c.quota, ...ek }, a, tx)
    );

  it("yılı değiştirmek ve yurt dışına almak OPERASYON'da BASARILI; katılım satırına gerekçe yazılmaz; kontenjan katılımcının altına indirilebilir", async () => {
    const d = await doktor();
    await ikiDestek(d.id, true);
    const c = await etkinlik({ baslangic: "2027-02-10" });
    expect((await ekle(c.id, veri(d.id), operasyon)).durum).toBe("BASARILI");
    const r = await duzenle(c, { startDate: gunCoz("2026-11-10")!, endDate: gunCoz("2026-11-10")!, isAbroad: true, quota: 1 }, operasyon);
    expect([r.durum, r.bildirimler]).toEqual(["BASARILI", []]);
    const sonra = await prisma.congress.findUniqueOrThrow({ where: { id: c.id } });
    expect([gunMetni(sonra.startDate), sonra.isAbroad, sonra.quota]).toEqual(["2026-11-10", true, 1]);
    expect((await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id } })).limitOverrideReason).toBeNull();
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_UPDATE", entityId: c.id } });
    expect(log.reason).toBeNull();
    expect(Object.keys(JSON.parse(log.afterData!)).sort()).toEqual(["endDate", "isAbroad", "location", "name", "quota", "specialty", "startDate"]);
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

describe("bildirim yok (K-6-6) — kolonlar şemada durur, uygulama yazmaz ve okumaz (§5.25 (l))", () => {
  it("kongre açma bildirim kolonlarını boş bırakır; düzenleme eski değeri silmez; liste bildirimle süzülmez", async () => {
    const id = await prisma.$transaction((tx) =>
      etkinlikAc({ name: "Yeni", startDate: gunCoz("2026-12-01")!, endDate: gunCoz("2026-12-01")!, location: "Ankara", isAbroad: false, specialty: null, quota: null }, yonetici, tx)
    );
    const yeni = await prisma.congress.findUniqueOrThrow({ where: { id } });
    expect([yeni.notificationDate, yeni.notificationRef]).toEqual([null, null]);
    expect(Object.keys(JSON.parse((await prisma.auditLog.findFirstOrThrow({ where: { action: "CONGRESS_CREATE", entityId: id } })).afterData!))).not.toContain("notificationDate");

    const eski = await etkinlik({ baslangic: "2026-12-20", bildirim: "2026-12-06" });
    await prisma.$transaction((tx) =>
      etkinlikGuncelle(eski.id, { name: "Ad", startDate: eski.startDate, endDate: eski.endDate, location: "X", isAbroad: false, specialty: null, quota: null }, yonetici, tx)
    );
    expect(gunMetni((await prisma.congress.findUniqueOrThrow({ where: { id: eski.id } })).notificationDate!)).toBe("2026-12-06");

    // Eski `?bildirim=eksik` adresi yok sayılır: süzgeç yoktur, liste bütün kongrelerdir.
    expect(suzgecCoz({ bildirim: "eksik" }).suzgec).toEqual(BOS_SUZGEC);
    const l = await etkinlikListesi(suzgecCoz({ bildirim: "eksik" }).suzgec, { skip: 0, take: 50 });
    expect(l.toplam).toBe(2);
    expect(Object.keys(l.satirlar[0])).not.toContain("bildirim");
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

describe("durum (K-6-10) — saklanmaz; süzgeç ve varsayılan sıra", () => {
  const BUGUN = gunCoz("2026-12-10")!;
  const kongre = async (bas: string, bit: string) => {
    no += 1;
    return prisma.congress.create({
      data: { name: `D${no}`, startDate: gunCoz(bas)!, endDate: gunCoz(bit)!, location: "X", isAbroad: false, createdById: yonetici.id },
    });
  };

  it("varsayılan sıra: yaklaşan ve devam edenler başlangıca göre artan, sonra tamamlananlar başlangıca göre azalan; satırda durum", async () => {
    const eskiBitmis = await kongre("2026-01-05", "2026-01-06");
    const yakinBitmis = await kongre("2026-11-20", "2026-11-22");
    const devam = await kongre("2026-12-09", "2026-12-11");
    const bugunBasliyor = await kongre("2026-12-10", "2026-12-10");
    const ileride = await kongre("2027-02-01", "2027-02-03");
    const l = await etkinlikListesi(BOS_SUZGEC, { skip: 0, take: 50 }, BUGUN);
    expect(l.satirlar.map((x) => x.id)).toEqual([devam.id, bugunBasliyor.id, ileride.id, yakinBitmis.id, eskiBitmis.id]);
    expect(l.satirlar.map((x) => x.durum)).toEqual(["devam", "devam", "yaklasan", "tamamlandi", "tamamlandi"]);
    // Sayfalama aynı sırayı böler.
    expect((await etkinlikListesi(BOS_SUZGEC, { skip: 2, take: 2 }, BUGUN)).satirlar.map((x) => x.id)).toEqual([ileride.id, yakinBitmis.id]);
  });

  it("?durum= süzgeci tarih karşılaştırmasıdır; yıl ve yurt süzgeciyle birleşir", async () => {
    const bitmis = await kongre("2026-11-20", "2026-11-22");
    const devam = await kongre("2026-12-09", "2026-12-11");
    const ileride = await kongre("2027-02-01", "2027-02-03");
    const idler = async (durum: "yaklasan" | "devam" | "tamamlandi", ek = {}) =>
      (await etkinlikListesi({ ...BOS_SUZGEC, durum, ...ek }, { skip: 0, take: 50 }, BUGUN)).satirlar.map((x) => x.id);
    expect(await idler("tamamlandi")).toEqual([bitmis.id]);
    expect(await idler("devam")).toEqual([devam.id]);
    expect(await idler("yaklasan")).toEqual([ileride.id]);
    expect(await idler("yaklasan", { yil: 2026 })).toEqual([]);
    expect((await etkinlikListesi({ ...BOS_SUZGEC, durum: "devam" }, { skip: 0, take: 50 }, BUGUN)).toplam).toBe(1);
  });

  it("tamamlanmış kongreye katılım engellenmez", async () => {
    const c = await etkinlik({ baslangic: "2020-03-01" });
    const d = await doktor();
    expect((await ekle(c.id, veri(d.id), operasyon)).durum).toBe("BASARILI");
  });
});

describe("katılımcı seçicisi (K-6-11)", () => {
  it("o kongrede aktif katılımı olan doktor listelenmez; iptal edilen yeniden listelenir; başka kongre etkilenmez", async () => {
    const [c, baska] = [await etkinlik({ baslangic: "2026-12-10" }), await etkinlik({ baslangic: "2026-12-11" })];
    const [kayitli, serbest] = [await doktor(), await doktor()];
    await ekle(c.id, veri(kayitli.id), yonetici);
    const idler = async (congressId: string) => (await katilimciSecenekleri(congressId)).map((d) => d.id);
    expect(await idler(c.id)).not.toContain(kayitli.id);
    expect(await idler(c.id)).toContain(serbest.id);
    expect(await idler(baska.id)).toContain(kayitli.id);

    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: c.id, doctorId: kayitli.id } });
    await prisma.$transaction((tx) => katilimIptal(k.id, c.id, "Gitmedi", yonetici, tx));
    expect(await idler(c.id)).toContain(kayitli.id);
  });

  it("adresle seçilen kayıtlı doktor 'kayıtlı' işaretlenir; servis ikinci kaydı KONGRE_AYNI_DOKTOR ile engeller", async () => {
    const c = await etkinlik({ baslangic: "2026-12-10" });
    const d = await doktor();
    expect((await secilenDoktorBilgisi(d.id, 2026, c.id))!.kayitli).toBe(false);
    await ekle(c.id, veri(d.id), yonetici);
    expect((await secilenDoktorBilgisi(d.id, 2026, c.id))!.kayitli).toBe(true);
    const r = await ekle(c.id, veri(d.id), operasyon);
    expect([r.durum, kodlar(r)]).toEqual(["ENGELLENDI", ["KONGRE_AYNI_DOKTOR"]]);
    // Seçilen doktorun özeti ciro, alım ve bakiye taşımaz (K-6-9).
    expect(Object.keys((await secilenDoktorBilgisi(d.id, 2026, c.id))!).sort()).toEqual(
      ["clinic", "fullName", "id", "kayitli", "region", "specialty", "yillik", "yurtdisi"].sort()
    );
  });
});

describe("doktor bazlı görünüm (K-6-12)", () => {
  it("katılım sayısı ve toplam masraf; iptal sayılmaz; yıl kongrenin başlangıç yılı; satır toplamı = paneldeki aktif masraf", async () => {
    const d = await doktor();
    const [a, b, iptalEdilen, gelecekYil] = [
      await etkinlik({ baslangic: "2026-03-10", yurtDisi: true }),
      await etkinlik({ baslangic: "2026-12-31" }),
      await etkinlik({ baslangic: "2026-06-10" }),
      await etkinlik({ baslangic: "2027-01-01" }),
    ];
    await ekle(a.id, veri(d.id, { registrationFee: new Decimal("100"), accommodationFee: new Decimal("20.25"), transportFee: new Decimal("0") }), yonetici);
    await ekle(b.id, veri(d.id, { registrationFee: new Decimal("50"), accommodationFee: new Decimal("0"), transportFee: new Decimal("9.75") }), yonetici);
    await ekle(iptalEdilen.id, veri(d.id, { registrationFee: new Decimal("999") }), yonetici);
    await ekle(gelecekYil.id, veri(d.id, { registrationFee: new Decimal("777") }), yonetici);
    const k = await prisma.congressAttendance.findFirstOrThrow({ where: { congressId: iptalEdilen.id } });
    await prisma.$transaction((tx) => katilimIptal(k.id, iptalEdilen.id, "Gitmedi", yonetici, tx));

    const [satir] = (await doktorBazliOzet(2026, { skip: 0, take: 50 })).satirlar;
    expect([satir.yillik, satir.yurtdisi, satir.masraf.toFixed(2)]).toEqual([2, 1, "180.00"]);
    const panel = await doktorKatilimlari(d.id, 2026);
    // Panel iptal edileni de listeler (durumuyla); 2027 kongresi yoktur.
    expect(panel.map((x) => [x.congressId, x.iptal])).toEqual([
      [a.id, false],
      [iptalEdilen.id, true],
      [b.id, false],
    ]);
    const aktifToplam = panel.filter((x) => !x.iptal).reduce((t, x) => t.plus(x.masraf), new Decimal(0));
    expect(aktifToplam.toFixed(2)).toBe(satir.masraf.toFixed(2));
    expect((await doktorBazliOzet(2027, { skip: 0, take: 50 })).satirlar[0].masraf.toFixed(2)).toBe("1277.50");
    // Panelin toplamı satırla aynı koşuldan (aktif katılımlar).
    const p = (await doktorKongrePaneli(d.id, 2026))!;
    expect([p.aktif, p.toplamMasraf.toFixed(2)]).toEqual([satir.yillik, satir.masraf.toFixed(2)]);
    expect(await doktorKongrePaneli((await doktor({ accountClass: "BAYI" })).id, 2026)).toBeNull();
  });

  it("sıra: masraf azalan, eşitlikte katılım sayısı azalan, sonra ad", async () => {
    const pahali = await prisma.doctor.create({ data: yeniDoktorVerisi("Zeki Pahalı") });
    const ikiKez = await prisma.doctor.create({ data: yeniDoktorVerisi("Ayla İki") });
    const birKez = await prisma.doctor.create({ data: yeniDoktorVerisi("Ahmet Bir") });
    const ayniBirKez = await prisma.doctor.create({ data: yeniDoktorVerisi("Ahmet Ayni") });
    const [c1, c2] = [await etkinlik({ baslangic: "2026-04-01" }), await etkinlik({ baslangic: "2026-05-01" })];
    const tutar = (t: string) => ({ registrationFee: new Decimal(t), accommodationFee: new Decimal("0"), transportFee: new Decimal("0") });
    await ekle(c1.id, veri(pahali.id, tutar("5000")), yonetici);
    await ekle(c1.id, veri(ikiKez.id, tutar("500")), yonetici);
    await ekle(c2.id, veri(ikiKez.id, tutar("500")), yonetici);
    await ekle(c1.id, veri(birKez.id, tutar("1000")), yonetici);
    await ekle(c2.id, veri(ayniBirKez.id, tutar("1000")), yonetici);
    const r = await doktorBazliOzet(2026, { skip: 0, take: 50 });
    expect(r.satirlar.map((x) => x.fullName)).toEqual(["Zeki Pahalı", "Ayla İki", "Ahmet Ayni", "Ahmet Bir"]);
    expect((await doktorBazliOzet(2026, { skip: 1, take: 2 })).satirlar.map((x) => x.fullName)).toEqual(["Ayla İki", "Ahmet Ayni"]);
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
    const v = { name: "X", startDate: gunCoz("2026-12-01")!, endDate: gunCoz("2026-12-02")!, location: "Ankara", isAbroad: false, specialty: null, quota: null };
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

  it("doktor bazlı görünüm ciro, alım ve bakiye okumaz: satır ve panel alanları yalnız katılım ve masraftır", async () => {
    const d = await doktor();
    await ikiDestek(d.id, true);
    const r = await doktorBazliOzet(2026, { skip: 0, take: 50 });
    expect(r.toplam).toBe(1);
    expect(Object.keys(r.satirlar[0]).sort()).toEqual(["clinic", "doctorId", "fullName", "masraf", "yillik", "yurtdisi"]);
    expect(r.satirlar[0]).toMatchObject({ doctorId: d.id, yillik: 2, yurtdisi: 2 });
    const k = await doktorKatilimlari(d.id, 2026);
    expect(Object.keys(k[0]).sort()).toEqual(["congressId", "endDate", "id", "iptal", "isAbroad", "kongre", "masraf", "reason", "startDate"]);
  });
});
