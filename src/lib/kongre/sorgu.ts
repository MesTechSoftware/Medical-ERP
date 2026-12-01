import type Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { BILDIRIM_GUN, bildirimDurumu, type BildirimDurumu } from "@/lib/kongre/kural";
import { destekSayilari } from "@/lib/kongre/kongre";
import type { KongreSuzgeci } from "@/lib/kongre/suzgec";

/**
 * Bilimsel toplantılar ekranının okumaları (KARARLAR §5.24). Kongre ekranlarında ciro, alım ve bakiye okunmaz;
 * doktor bazlı görünüm yalnız destek SAYILARINI okur — tutar ve masraf yalnız etkinlik bazındadır (§5.24 (l), (n)).
 * Toplamlar veritabanında `SUM` ile alınır (X-5 §(4)); sayılar saklanmaz, her okumada hesaplanır.
 */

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
  /** Aktif katılımların kayıt + konaklama + ulaşım toplamı (etkinlik bazında). */
  toplamMasraf: Decimal;
  bildirim: BildirimDurumu;
};

/** "Bildirimi eksik": tarih boş ya da başlangıçtan 15 günden az önce girilmiş (K-6 §(7) — yalnız bilgi). */
async function bildirimiEksikIdler(): Promise<string[]> {
  const satirlar = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Congress"
    WHERE "notificationDate" IS NULL OR ("startDate" - "notificationDate") < ${BILDIRIM_GUN}`;
  return satirlar.map((s) => s.id);
}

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

export async function etkinlikListesi(
  s: KongreSuzgeci,
  sayfa: { skip: number; take: number }
): Promise<{ satirlar: EtkinlikSatiri[]; toplam: number }> {
  const ve: Prisma.CongressWhereInput[] = [];
  if (s.yil !== null) ve.push({ startDate: yilAraligi(s.yil) });
  if (s.yurt) ve.push({ isAbroad: s.yurt === "disi" });
  if (s.bildirim === "eksik") ve.push({ id: { in: await bildirimiEksikIdler() } });
  const where: Prisma.CongressWhereInput = ve.length > 0 ? { AND: ve } : {};
  const [hamlar, toplam] = await Promise.all([
    prisma.congress.findMany({ where, orderBy: [{ startDate: "desc" }, { id: "asc" }], skip: sayfa.skip, take: sayfa.take }),
    prisma.congress.count({ where }),
  ]);
  const toplamlar = await etkinlikToplamlari(hamlar.map((c) => c.id));
  return {
    satirlar: hamlar.map((c) => {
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
        bildirim: bildirimDurumu(c),
      };
    }),
    toplam,
  };
}

/** Doktor bazlı satır: yalnız sayılar — tutar alanı yoktur (§5.24 (l)). */
export type DoktorDestekSatiri = { doctorId: string; fullName: string; clinic: string | null; yillik: number; yurtdisi: number };

/** Seçili yılda desteği olan doktorlar, çok destek alan önce; iptal edilmiş katılım sayılmaz. */
export async function doktorBazliSayilar(yil: number, sayfa: { skip: number; take: number }): Promise<{ satirlar: DoktorDestekSatiri[]; toplam: number }> {
  const a = yilAraligi(yil);
  const [satirlar, [{ toplam }]] = await Promise.all([
    prisma.$queryRaw<DoktorDestekSatiri[]>`
      SELECT d.id AS "doctorId", d."fullName", d.clinic,
             COUNT(*)::int AS yillik, COUNT(*) FILTER (WHERE c."isAbroad")::int AS yurtdisi
      FROM "CongressAttendance" k
      JOIN "Congress" c ON c.id = k."congressId"
      JOIN "Doctor" d ON d.id = k."doctorId"
      WHERE k."cancelledAt" IS NULL AND c."startDate" >= ${a.gte} AND c."startDate" < ${a.lt}
      GROUP BY d.id, d."fullName", d.clinic
      ORDER BY yillik DESC, d."fullName" ASC, d.id ASC
      OFFSET ${sayfa.skip} LIMIT ${sayfa.take}`,
    prisma.$queryRaw<{ toplam: number }[]>`
      SELECT COUNT(DISTINCT k."doctorId")::int AS toplam
      FROM "CongressAttendance" k JOIN "Congress" c ON c.id = k."congressId"
      WHERE k."cancelledAt" IS NULL AND c."startDate" >= ${a.gte} AND c."startDate" < ${a.lt}`,
  ]);
  return { satirlar, toplam };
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
  const congress = await prisma.congress.findUnique({ where: { id } });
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
    bildirim: bildirimDurumu(congress),
    katilimcilar,
    aktifKatilimci: katilimcilar.filter((k) => k.iptal === null).length,
    toplamMasraf: masraf,
  };
}

/** Katılımcı seçicisi: aktif `DOKTOR` carileri — yalnız ad, klinik, uzmanlık, bölge (ciro/bakiye yok, §5.24 (n)). */
export async function katilimciSecenekleri(): Promise<{ id: string; fullName: string; clinic: string | null; specialty: string | null; region: string | null }[]> {
  return prisma.doctor.findMany({
    where: { accountClass: "DOKTOR", status: "AKTIF" },
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
    select: { id: true, fullName: true, clinic: true, specialty: true, region: true },
  });
}

/**
 * Katılımcı ekleme kutusu: seçilen doktorun etkinlik yılındaki destek sayıları (iptal hariç). Aktif `DOKTOR` değilse
 * `null` — seçicide de yoktur. Tutar okunmaz.
 */
export async function secilenDoktorBilgisi(doctorId: string, yil: number) {
  const d = await prisma.doctor.findFirst({
    where: { id: doctorId, accountClass: "DOKTOR", status: "AKTIF" },
    select: { id: true, fullName: true, clinic: true, specialty: true, region: true },
  });
  if (!d) return null;
  return { ...d, ...(await destekSayilari(doctorId, yil, prisma)) };
}
