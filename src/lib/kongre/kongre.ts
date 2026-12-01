import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { AUDIT_ACTIONS, createAuditLog } from "@/lib/audit";
import { engel, gerekceEngeli, sonucOlustur, basarili, type IslemSonucu } from "@/lib/sonuc";
import { simdi } from "@/lib/zaman";
import { asilanSinirlar, etkinlikYili, gunMetni, sinirBildirimleri } from "@/lib/kongre/kural";
import type { EtkinlikVerisi, KatilimVerisi } from "@/lib/kongre/form";

/**
 * Kongre kütüğünün yazma yolu (K-6 §(3), §(6); KARARLAR §5.24). İş kuralı burada tek yerdedir; action'lar yalnız
 * oturum ve formu çözer. Her yazım ve denetim kaydı AYNI transaction'dadır (`tx`): biri yazılamazsa ikisi de yoktur.
 * Satır kilidi alınmaz — eşzamanlı kayıtla sınırın birlikte aşılması kabul edilmiştir (§5.24 (k), ADR-012); aynı
 * etkinlikte aynı doktora ikinci aktif kayıt kısmi tekil indeksle engellenir. Sayaç saklanmaz.
 */

export type KongreAktoru = { id: string; role: Role };
type Tx = Prisma.TransactionClient;

/**
 * Etkinlik başlangıcı `yil` içinde olan, iptal edilmemiş katılımların sayısı ve bunlardan yurt dışı olanlar.
 * `haric`: sayılmayacak etkinlik (düzenlenen etkinliğin kendi katılımı yeni değerleriyle ayrıca eklenir).
 */
export async function destekSayilari(doctorId: string, yil: number, tx: Tx, haric?: string): Promise<{ yillik: number; yurtdisi: number }> {
  const aralik = { gte: new Date(Date.UTC(yil, 0, 1)), lt: new Date(Date.UTC(yil + 1, 0, 1)) };
  const etkinlik = haric ? { startDate: aralik, id: { not: haric } } : { startDate: aralik };
  const kosul = { doctorId, cancelledAt: null, congress: etkinlik };
  const [yillik, yurtdisi] = await Promise.all([
    tx.congressAttendance.count({ where: kosul }),
    tx.congressAttendance.count({ where: { ...kosul, congress: { ...etkinlik, isAbroad: true } } }),
  ]);
  return { yillik, yurtdisi };
}

const etkinlikKaydi = (v: EtkinlikVerisi) => ({
  ...v,
  startDate: gunMetni(v.startDate),
  endDate: gunMetni(v.endDate),
  notificationDate: v.notificationDate ? gunMetni(v.notificationDate) : null,
});

export async function etkinlikAc(v: EtkinlikVerisi, aktor: KongreAktoru, tx: Tx): Promise<string> {
  const c = await tx.congress.create({ data: { ...v, createdById: aktor.id } });
  await createAuditLog(
    { actorId: aktor.id, action: AUDIT_ACTIONS.CONGRESS_CREATE, entityType: "Congress", entityId: c.id, after: etkinlikKaydi(v) },
    tx
  );
  return c.id;
}

/**
 * Etkinlik düzenlenir, silinmez (§5.24 (m)). Kontenjan mevcut aktif katılımcının altına indirilebilir: bilgi değil kayıttır.
 * Başlangıç yılı değişir ya da etkinlik yurt dışına alınırsa aktif katılımcıların yıllık / yurt dışı sınırı yeniden
 * denetlenir — düzenleme, katılım eklemeyle aynı sınırı gerekçesiz aşamaz (§5.24 (j)): `OPERASYON`'a engel,
 * `YONETICI` gerekçeyle kaydeder; gerekçe, sınırı aşan ve aşım gerekçesi boş katılım satırlarına ve denetim kaydına yazılır.
 */
export async function etkinlikGuncelle(id: string, v: EtkinlikVerisi, aktor: KongreAktoru, tx: Tx, asimGerekcesi = ""): Promise<IslemSonucu> {
  const once = await tx.congress.findUnique({ where: { id } });
  if (!once) return engel("KONGRE_BULUNAMADI");

  const yil = etkinlikYili(v.startDate);
  const yilDegisti = yil !== etkinlikYili(once.startDate);
  const yurtDisinaAlindi = v.isAbroad && !once.isAbroad;
  const asanKatilimlar: string[] = [];
  // Aynı kural birden çok doktorda aşılırsa en yüksek sayı bildirilir (metin doktor adı taşımaz).
  const enYuksek = new Map<string, ReturnType<typeof asilanSinirlar>[number]>();
  if (yilDegisti || yurtDisinaAlindi) {
    const katilimlar = await tx.congressAttendance.findMany({ where: { congressId: id, cancelledAt: null }, select: { id: true, doctorId: true } });
    for (const k of katilimlar) {
      const sayilar = await destekSayilari(k.doctorId, yil, tx, id);
      const doktorun = asilanSinirlar({ yil, ...sayilar, isAbroad: v.isAbroad, aktifKatilimci: 0, quota: null })
        // Yıl aynı kaldıysa yıllık sayı değişmemiştir; o sınır bu düzenlemenin sonucu değildir.
        .filter((a) => yilDegisti || a.kural === "KONGRE_YURTDISI_LIMIT");
      if (doktorun.length > 0) asanKatilimlar.push(k.id);
      for (const a of doktorun) {
        const onceki = enYuksek.get(a.kural);
        if (!onceki || a.parametreler.sayi > onceki.parametreler.sayi) enYuksek.set(a.kural, a);
      }
    }
  }
  const asilan = [...enYuksek.values()];
  const bildirimler = sinirBildirimleri(asilan, aktor.role);
  if (asilan.length > 0 && (aktor.role !== "YONETICI" || asimGerekcesi === "")) return sonucOlustur(bildirimler);
  const asim = asilan.length > 0 ? asimGerekcesi : null;

  await tx.congress.update({ where: { id }, data: v });
  if (asim) {
    await tx.congressAttendance.updateMany({ where: { id: { in: asanKatilimlar }, limitOverrideReason: null }, data: { limitOverrideReason: asim } });
  }
  const onceKaydi = etkinlikKaydi({
    name: once.name,
    startDate: once.startDate,
    endDate: once.endDate,
    location: once.location,
    isAbroad: once.isAbroad,
    specialty: once.specialty,
    quota: once.quota,
    notificationDate: once.notificationDate,
    notificationRef: once.notificationRef,
  });
  await createAuditLog(
    {
      actorId: aktor.id,
      action: AUDIT_ACTIONS.CONGRESS_UPDATE,
      entityType: "Congress",
      entityId: id,
      before: onceKaydi,
      after: { ...etkinlikKaydi(v), ...(asim ? { asilanSinirlar: asilan.map((a) => a.kural), asanKatilimlar } : {}) },
      gerekce: asim ?? undefined,
    },
    tx
  );
  return asim ? { durum: "BASARILI_UYARILI", kademe: "YUMUSAK", bildirimler } : basarili();
}

/**
 * Katılım ekler (K-6-2 … K-6-5, K-6-7). Sıra: etkinlik → cari (aktif `DOKTOR`) → uzmanlık beyanı → aynı etkinlikte
 * aktif kayıt → sınırlar (kontenjan, yıllık, yurt dışı; etkinliğin yılına göre). Sınır aşımında `OPERASYON`'a engel,
 * `YONETICI`'ye gerekçe diyaloğu; gerekçeyle kayıt yapılır, gerekçe katılım satırında ve denetim kaydındadır.
 */
export async function katilimEkle(congressId: string, g: KatilimVerisi, aktor: KongreAktoru, tx: Tx): Promise<IslemSonucu> {
  const congress = await tx.congress.findUnique({ where: { id: congressId }, select: { id: true, startDate: true, isAbroad: true, quota: true } });
  if (!congress) return engel("KONGRE_BULUNAMADI");
  const doktor = await tx.doctor.findUnique({ where: { id: g.doctorId }, select: { accountClass: true, status: true, fullName: true } });
  if (!doktor) return engel("DOKTOR_BULUNAMADI", {}, "doctorId");
  if (doktor.accountClass !== "DOKTOR") return engel("KONGRE_YALNIZ_DOKTOR", {}, "doctorId");
  if (doktor.status !== "AKTIF") return engel("DOKTOR_PASIF", {}, "doctorId");
  if (!g.specialtyDeclared) return engel("KONGRE_UZMANLIK_BEYANI", {}, "specialtyDeclared");
  const mevcut = await tx.congressAttendance.findFirst({ where: { congressId, doctorId: g.doctorId, cancelledAt: null }, select: { id: true } });
  if (mevcut) return engel("KONGRE_AYNI_DOKTOR", {}, "doctorId");

  const yil = etkinlikYili(congress.startDate);
  const [sayilar, aktifKatilimci] = await Promise.all([
    destekSayilari(g.doctorId, yil, tx),
    tx.congressAttendance.count({ where: { congressId, cancelledAt: null } }),
  ]);
  const asilan = asilanSinirlar({ yil, ...sayilar, isAbroad: congress.isAbroad, aktifKatilimci, quota: congress.quota });
  const bildirimler = sinirBildirimleri(asilan, aktor.role);
  // OPERASYON: SERT → engel. YONETICI gerekçesiz: YUMUSAK → gerekçe diyaloğu (ONAY_GEREKLI). Kayıt yazılmaz.
  if (asilan.length > 0 && (aktor.role !== "YONETICI" || g.asimGerekcesi === "")) return sonucOlustur(bildirimler);
  const asim = asilan.length > 0 ? g.asimGerekcesi : null;

  const k = await tx.congressAttendance.create({
    data: {
      congressId,
      doctorId: g.doctorId,
      registrationFee: g.registrationFee,
      accommodationFee: g.accommodationFee,
      transportFee: g.transportFee,
      reason: g.reason,
      specialtyDeclared: true,
      limitOverrideReason: asim,
      createdById: aktor.id,
    },
  });
  await createAuditLog(
    {
      actorId: aktor.id,
      action: AUDIT_ACTIONS.CONGRESS_ATTENDANCE_CREATE,
      entityType: "Congress",
      entityId: congressId,
      after: {
        katilimId: k.id,
        doctorId: g.doctorId,
        doctorName: doktor.fullName,
        registrationFee: g.registrationFee.toFixed(2),
        accommodationFee: g.accommodationFee.toFixed(2),
        transportFee: g.transportFee.toFixed(2),
        reason: g.reason,
        ...(asim ? { limitOverrideReason: asim, asilanSinirlar: asilan.map((a) => a.kural) } : {}),
      },
      gerekce: asim ?? undefined,
    },
    tx
  );
  // Gerekçeyle geçilen sınır yutulmaz: işlem tamamlanır, aşılan sınırlar bildirilir (X-4 §(7)).
  return asim ? { durum: "BASARILI_UYARILI", kademe: "YUMUSAK", bildirimler } : basarili();
}

/**
 * Katılım silinmez; gerekçeyle iptal edilir (§5.24 (m)). İptal edilmiş katılım sayılara ve kontenjana girmez.
 * Katılım verilen etkinliğe ait değilse bulunamadı döner (action o etkinliğin sayfasını tazeler).
 */
export async function katilimIptal(katilimId: string, congressId: string, gerekce: string, aktor: KongreAktoru, tx: Tx): Promise<IslemSonucu> {
  const hata = gerekceEngeli(gerekce, "gerekce");
  if (hata) return hata;
  const k = await tx.congressAttendance.findFirst({ where: { id: katilimId, congressId }, select: { congressId: true, doctorId: true, cancelledAt: true } });
  if (!k) return engel("KONGRE_KATILIM_BULUNAMADI");
  // Koşullu yazım: eşzamanlı ikinci iptal ikinci kez yazmaz.
  const { count } = await tx.congressAttendance.updateMany({
    where: { id: katilimId, cancelledAt: null },
    data: { cancelledAt: simdi(), cancelledById: aktor.id, cancelReason: gerekce },
  });
  if (count === 0) return engel("KONGRE_KATILIM_ZATEN_IPTAL");
  await createAuditLog(
    {
      actorId: aktor.id,
      action: AUDIT_ACTIONS.CONGRESS_ATTENDANCE_CANCEL,
      entityType: "Congress",
      entityId: k.congressId,
      before: { katilimId, doctorId: k.doctorId, durum: "AKTIF" },
      after: { katilimId, doctorId: k.doctorId, durum: "IPTAL" },
      gerekce,
    },
    tx
  );
  return basarili();
}
