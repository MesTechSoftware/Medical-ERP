import type Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { destekSayilari } from "@/lib/kongre/kongre";
import { gunMetni, kongreDurumu, type KongreDurumu } from "@/lib/kongre/kural";
import { bugun, simdi } from "@/lib/zaman";
import type { KongreSuzgeci } from "@/lib/kongre/suzgec";

/**
 * Kongreler ekranının okumaları (KARARLAR §5.24, §5.25). Kongre ekranlarında ciro, alım ve bakiye okunmaz (§5.25 (n)).
 * Toplamlar veritabanında `SUM` ile alınır (X-5 §(4)); sayılar saklanmaz, her okumada hesaplanır. Bildirim kolonları
 * okunmaz (§5.25 (l)).
 */

/** Okunan kongre alanları — bildirim kolonları seçilmez (§5.25 (l)). */
const KONGRE_SECIMI = {
  id: true,
  name: true,
  startDate: true,
  endDate: true,
  location: true,
  isAbroad: true,
  specialty: true,
  quota: true,
} as const satisfies Prisma.CongressSelect;

const yilAraligi = (yil: number) => ({ gte: new Date(Date.UTC(yil, 0, 1)), lt: new Date(Date.UTC(yil + 1, 0, 1)) });

export type EtkinlikSatiri = {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  location: string;
  isAbroad: boolean;
  quota: number | null;
  aktifKatilimci: number;
  /** Aktif katılımların kayıt + konaklama + ulaşım toplamı (kongre bazında). */
  toplamMasraf: Decimal;
  durum: KongreDurumu;
};

/** Etkinliklerin aktif katılımcı sayısı ve masraf toplamı — tek gruplu sorgu. */
async function etkinlikToplamlari(idler: string[]): Promise<Map<string, { adet: number; masraf: Decimal }>> {
  if (idler.length === 0) return new Map();
  const satirlar = await prisma.$queryRaw<{ congressId: string; adet: number; masraf: Decimal }[]>`
    SELECT "congressId", COUNT(*)::int AS adet,
           COALESCE(SUM("registrationFee" + "accommodationFee" + "transportFee"), 0) AS masraf
    FROM "CongressAttendance"
    WHERE "cancelledAt" IS NULL AND "congressId" IN (${Prisma.join(idler)})
    GROUP BY "congressId"`;
  return new Map(satirlar.map((s) => [s.congressId, { adet: s.adet, masraf: s.masraf }]));
}

/** Listenin koşulu (ham SQL): yıl, yurt içi/dışı ve durum — durum `gun` ile tarih karşılaştırmasıdır (K-6-10). */
function listeKosulu(s: KongreSuzgeci, gun: Prisma.Sql): Prisma.Sql {
  const ve: Prisma.Sql[] = [];
  if (s.yil !== null) {
    const a = yilAraligi(s.yil);
    ve.push(Prisma.sql`"startDate" >= ${a.gte} AND "startDate" < ${a.lt}`);
  }
  if (s.yurt) ve.push(Prisma.sql`"isAbroad" = ${s.yurt === "disi"}`);
  if (s.durum === "yaklasan") ve.push(Prisma.sql`"startDate" > ${gun}`);
  if (s.durum === "devam") ve.push(Prisma.sql`"startDate" <= ${gun} AND "endDate" >= ${gun}`);
  if (s.durum === "tamamlandi") ve.push(Prisma.sql`"endDate" < ${gun}`);
  return ve.length > 0 ? Prisma.sql`WHERE ${Prisma.join(ve, " AND ")}` : Prisma.empty;
}

/**
 * Kongre listesi. Varsayılan sıra (K-6-10): önce yaklaşan ve devam edenler başlangıca göre artan, sonra tamamlananlar
 * başlangıca göre azalan, eşitlikte kimlik. Bu sıra Prisma `orderBy` ile ifade edilmez: sayfanın kimlikleri ham SQL ile
 * alınır, satırlar ardından okunur. `gun`: İstanbul günü (`bugun()`); durum saklanmaz.
 */
export async function etkinlikListesi(
  s: KongreSuzgeci,
  sayfa: { skip: number; take: number },
  gun: Date = bugun(simdi())
): Promise<{ satirlar: EtkinlikSatiri[]; toplam: number }> {
  // `date` kolonu gün metniyle karşılaştırılır: oturumun saat dilimi sonucu kaydırmaz (E-1).
  const g = Prisma.sql`${gunMetni(gun)}::date`;
  const kosul = listeKosulu(s, g);
  const [idler, [{ toplam }]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Congress" ${kosul}
      ORDER BY ("endDate" < ${g}),
               CASE WHEN "endDate" >= ${g} THEN "startDate" END ASC,
               "startDate" DESC, id ASC
      OFFSET ${sayfa.skip} LIMIT ${sayfa.take}`,
    prisma.$queryRaw<{ toplam: number }[]>`SELECT COUNT(*)::int AS toplam FROM "Congress" ${kosul}`,
  ]);
  const sira = idler.map((x) => x.id);
  const [hamlar, toplamlar] = await Promise.all([
    prisma.congress.findMany({ where: { id: { in: sira } }, select: KONGRE_SECIMI }),
    etkinlikToplamlari(sira),
  ]);
  const satir = new Map(hamlar.map((c) => [c.id, c]));
  return {
    satirlar: sira.map((id) => {
      const c = satir.get(id)!;
      const t = toplamlar.get(c.id);
      return {
        id: c.id,
        name: c.name,
        startDate: c.startDate,
        endDate: c.endDate,
        location: c.location,
        isAbroad: c.isAbroad,
        quota: c.quota,
        aktifKatilimci: t?.adet ?? 0,
        toplamMasraf: t?.masraf ?? new Prisma.Decimal(0),
        durum: kongreDurumu(c, gun),
      };
    }),
    toplam,
  };
}

/**
 * Doktor bazlı satır (K-6-12): seçili yılın katılım sayısı, yurt dışı sayısı ve toplam kongre masrafı (brüt). Bu geçmiş
 * harcamanın toplamıdır — hak, bakiye ya da hedef değildir (§5.25 (m)); ciro, alım ve bakiye okunmaz (§5.25 (n)).
 */
export type DoktorOzetSatiri = { doctorId: string; fullName: string; clinic: string | null; yillik: number; yurtdisi: number; masraf: Decimal };

/**
 * Seçili yılda katılımı olan doktorlar; sıra masraf azalan, katılım sayısı azalan, ad, kimlik. İptal edilmiş katılım
 * sayıya ve masrafa girmez; yıl kongrenin başlangıç yılıdır. Yalnız katılım, kongre ve cari tablosu okunur (K-6-9).
 */
export async function doktorBazliOzet(yil: number, sayfa: { skip: number; take: number }): Promise<{ satirlar: DoktorOzetSatiri[]; toplam: number }> {
  const a = yilAraligi(yil);
  const [satirlar, [{ toplam }]] = await Promise.all([
    prisma.$queryRaw<DoktorOzetSatiri[]>`
      SELECT d.id AS "doctorId", d."fullName", d.clinic,
             COUNT(*)::int AS yillik, COUNT(*) FILTER (WHERE c."isAbroad")::int AS yurtdisi,
             COALESCE(SUM(k."registrationFee" + k."accommodationFee" + k."transportFee"), 0) AS masraf
      FROM "CongressAttendance" k
      JOIN "Congress" c ON c.id = k."congressId"
      JOIN "Doctor" d ON d.id = k."doctorId"
      WHERE k."cancelledAt" IS NULL AND c."startDate" >= ${a.gte} AND c."startDate" < ${a.lt}
      GROUP BY d.id, d."fullName", d.clinic
      ORDER BY masraf DESC, yillik DESC, d."fullName" ASC, d.id ASC
      OFFSET ${sayfa.skip} LIMIT ${sayfa.take}`,
    prisma.$queryRaw<{ toplam: number }[]>`
      SELECT COUNT(DISTINCT k."doctorId")::int AS toplam
      FROM "CongressAttendance" k JOIN "Congress" c ON c.id = k."congressId"
      WHERE k."cancelledAt" IS NULL AND c."startDate" >= ${a.gte} AND c."startDate" < ${a.lt}`,
  ]);
  return { satirlar, toplam };
}

export type DoktorKatilimi = {
  id: string;
  congressId: string;
  kongre: string;
  startDate: Date;
  endDate: Date;
  isAbroad: boolean;
  reason: string;
  masraf: Decimal;
  iptal: boolean;
};

/** Doktor panelinin listesi (K-6-12): seçili yılın katılımları, iptal edilenler dahil (durumuyla), kongre tarihine göre. */
export async function doktorKatilimlari(doctorId: string, yil: number): Promise<DoktorKatilimi[]> {
  const a = yilAraligi(yil);
  return prisma.$queryRaw<DoktorKatilimi[]>`
    SELECT k.id, k."congressId", c.name AS kongre, c."startDate", c."endDate", c."isAbroad", k.reason,
           (k."registrationFee" + k."accommodationFee" + k."transportFee") AS masraf,
           (k."cancelledAt" IS NOT NULL) AS iptal
    FROM "CongressAttendance" k JOIN "Congress" c ON c.id = k."congressId"
    WHERE k."doctorId" = ${doctorId} AND c."startDate" >= ${a.gte} AND c."startDate" < ${a.lt}
    ORDER BY c."startDate" ASC, k."createdAt" ASC, k.id ASC`;
}

/**
 * Doktor paneli: carinin adı ve kliniği, seçili yılın katılımları ve aktif katılımların masraf toplamı (veritabanında
 * `SUM` — satırdaki toplamla aynı koşul, X-5 §(4)); kimlik bir `DOKTOR` değilse `null`.
 */
export async function doktorKongrePaneli(doctorId: string, yil: number) {
  const doktor = await prisma.doctor.findFirst({ where: { id: doctorId, accountClass: "DOKTOR" }, select: { id: true, fullName: true, clinic: true } });
  if (!doktor) return null;
  const a = yilAraligi(yil);
  const [katilimlar, [{ adet, masraf }]] = await Promise.all([
    doktorKatilimlari(doctorId, yil),
    prisma.$queryRaw<{ adet: number; masraf: Decimal }[]>`
      SELECT COUNT(*)::int AS adet, COALESCE(SUM(k."registrationFee" + k."accommodationFee" + k."transportFee"), 0) AS masraf
      FROM "CongressAttendance" k JOIN "Congress" c ON c.id = k."congressId"
      WHERE k."doctorId" = ${doctorId} AND k."cancelledAt" IS NULL AND c."startDate" >= ${a.gte} AND c."startDate" < ${a.lt}`,
  ]);
  return { doktor, katilimlar, aktif: adet, toplamMasraf: masraf };
}

export type KatilimSatiri = {
  id: string;
  doctorId: string;
  doktor: string;
  klinik: string | null;
  registrationFee: Decimal;
  accommodationFee: Decimal;
  transportFee: Decimal;
  toplam: Decimal;
  reason: string;
  limitOverrideReason: string | null;
  kaydeden: string | null;
  createdAt: Date;
  iptal: { eden: string | null; zaman: Date; gerekce: string } | null;
};

async function adlar(idler: (string | null)[]): Promise<Map<string, string>> {
  const tekil = [...new Set(idler.filter((i): i is string => i !== null))];
  if (tekil.length === 0) return new Map();
  const u = await prisma.user.findMany({ where: { id: { in: tekil } }, select: { id: true, name: true } });
  return new Map(u.map((x) => [x.id, x.name]));
}

/** Etkinlik ve katılımcıları (aktifler önce, sonra kayıt sırası). Bulunmazsa `null`. */
export async function etkinlikDetayi(id: string) {
  const congress = await prisma.congress.findUnique({ where: { id }, select: KONGRE_SECIMI });
  if (!congress) return null;
  const hamlar = await prisma.$queryRaw<
    (Omit<KatilimSatiri, "kaydeden" | "iptal"> & { createdById: string; cancelledAt: Date | null; cancelledById: string | null; cancelReason: string | null })[]
  >`
    SELECT k.id, k."doctorId", d."fullName" AS doktor, d.clinic AS klinik,
           k."registrationFee", k."accommodationFee", k."transportFee",
           (k."registrationFee" + k."accommodationFee" + k."transportFee") AS toplam,
           k.reason, k."limitOverrideReason", k."createdById", k."createdAt",
           k."cancelledAt", k."cancelledById", k."cancelReason"
    FROM "CongressAttendance" k JOIN "Doctor" d ON d.id = k."doctorId"
    WHERE k."congressId" = ${id}
    ORDER BY (k."cancelledAt" IS NOT NULL), k."createdAt", k.id`;
  const ad = await adlar(hamlar.flatMap((h) => [h.createdById, h.cancelledById]));
  const katilimcilar: KatilimSatiri[] = hamlar.map(({ createdById, cancelledAt, cancelledById, cancelReason, ...k }) => ({
    ...k,
    kaydeden: ad.get(createdById) ?? null,
    iptal: cancelledAt ? { eden: cancelledById ? (ad.get(cancelledById) ?? null) : null, zaman: cancelledAt, gerekce: cancelReason ?? "" } : null,
  }));
  const [{ masraf }] = await prisma.$queryRaw<{ masraf: Decimal }[]>`
    SELECT COALESCE(SUM("registrationFee" + "accommodationFee" + "transportFee"), 0) AS masraf
    FROM "CongressAttendance" WHERE "congressId" = ${id} AND "cancelledAt" IS NULL`;
  return {
    congress,
    katilimcilar,
    aktifKatilimci: katilimcilar.filter((k) => k.iptal === null).length,
    toplamMasraf: masraf,
  };
}

/**
 * Katılımcı seçicisi: aktif `DOKTOR` carileri — yalnız ad, klinik, uzmanlık, bölge (ciro/bakiye yok, §5.25 (n)). O
 * kongrede iptal edilmemiş katılımı olan doktor listelenmez (§5.25 (p), K-6-11).
 */
export async function katilimciSecenekleri(
  congressId: string
): Promise<{ id: string; fullName: string; clinic: string | null; specialty: string | null; region: string | null }[]> {
  return prisma.doctor.findMany({
    where: { accountClass: "DOKTOR", status: "AKTIF", congressAttendances: { none: { congressId, cancelledAt: null } } },
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
    select: { id: true, fullName: true, clinic: true, specialty: true, region: true },
  });
}

/**
 * Katılımcı ekleme kutusu: seçilen doktorun kongre yılındaki katılım sayıları (iptal hariç) ve bu kongrede aktif
 * katılımı olup olmadığı (`kayitli` — adres elle verilmişse ekran formu çizmez, K-6-11). Aktif `DOKTOR` değilse `null`
 * — seçicide de yoktur. Tutar okunmaz.
 */
export async function secilenDoktorBilgisi(doctorId: string, yil: number, congressId: string) {
  const d = await prisma.doctor.findFirst({
    where: { id: doctorId, accountClass: "DOKTOR", status: "AKTIF" },
    select: { id: true, fullName: true, clinic: true, specialty: true, region: true },
  });
  if (!d) return null;
  const [sayilar, aktif] = await Promise.all([
    destekSayilari(doctorId, yil, prisma),
    prisma.congressAttendance.count({ where: { congressId, doctorId, cancelledAt: null } }),
  ]);
  return { ...d, ...sayilar, kayitli: aktif > 0 };
}
