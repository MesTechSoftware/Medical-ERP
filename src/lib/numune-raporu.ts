import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { kapsamliDoktorlariGetir } from "@/lib/doctor";
import { taninmayanRol } from "@/lib/roles";
import { sayilanBelgeler } from "@/lib/sayilan-belgeler";

/**
 * Numune raporu (A-2-4): dönemde sevk edilen ve iade edilen numune **adedi** — tutarı yoktur (bedelsiz).
 * Sevk sevk tarihine, iade iade tarihine göre döneme girer (A-1 eki ile aynı eksen); net eksi olabilir.
 * Numune siparişin satıcısına yazılır (X-13 §(4)). `kapsamliDoktorlariGetir()` yalnız doktor süzgecinin
 * seçeneklerini ve satıcının seçebileceği doktoru daraltır.
 */
export type NumuneSuzgeci = { doktorId: string | null; urunId: string | null; saticiId: string | null };

export type NumuneSatiri = {
  anahtar: string;
  doktorAdi: string;
  urunAdi: string;
  /** Bayi siparişinde satıcı yoktur. */
  saticiAdi: string | null;
  sevk: number;
  iade: number;
  net: number;
};

type Kullanici = { id: string; role: Role };

/** Kimin satırları: satıcı yalnız kendi siparişlerini, yönetici hepsini okur; rapor OPERASYON'a kapalıdır. */
function saticiKisiti(kullanici: Kullanici, istenen: string | null): string | null {
  switch (kullanici.role) {
    case "SATICI":
      return kullanici.id;
    case "YONETICI":
      return istenen;
    case "OPERASYON":
      throw new Error("Numune raporu OPERASYON'a kapalıdır (A-2-4).");
    default:
      return taninmayanRol(kullanici.role);
  }
}

const KALEM = {
  productId: true,
  product: { select: { name: true } },
  order: {
    select: { doctorId: true, sellerId: true, doctor: { select: { fullName: true } }, seller: { select: { name: true } } },
  },
} as const;

export async function numuneRaporu(
  kullanici: Kullanici,
  donem: { baslangic: Date; bitis: Date },
  suzgec: NumuneSuzgeci
): Promise<NumuneSatiri[]> {
  const saticiId = saticiKisiti(kullanici, suzgec.saticiId);
  if (suzgec.doktorId && kullanici.role === "SATICI") {
    const kapsamda = await prisma.doctor.count({ where: { AND: [{ id: suzgec.doktorId }, kapsamliDoktorlariGetir(kullanici)] } });
    if (kapsamda === 0) return [];
  }
  const kalem = {
    ...(suzgec.urunId ? { productId: suzgec.urunId } : {}),
    order: { ...(suzgec.doktorId ? { doctorId: suzgec.doktorId } : {}), ...(saticiId ? { sellerId: saticiId } : {}) },
  };
  const aralik = { gte: donem.baslangic, lt: donem.bitis };
  const [sevkler, iadeler] = await Promise.all([
    prisma.shipmentItem.findMany({
      where: { AND: [sayilanBelgeler.numuneSevkSatiri, { shipment: { shippedAt: aralik } }, { orderItem: kalem }] },
      select: { quantity: true, orderItem: { select: KALEM } },
    }),
    prisma.returnNoteItem.findMany({
      where: { AND: [sayilanBelgeler.numuneIadeSatiri, { returnNote: { createdAt: aralik } }, { orderItem: kalem }] },
      select: { quantity: true, orderItem: { select: KALEM } },
    }),
  ]);

  const satirlar = new Map<string, NumuneSatiri>();
  const ekle = (k: (typeof sevkler)[number], alan: "sevk" | "iade") => {
    const { productId, product, order } = k.orderItem;
    const anahtar = `${order.doctorId}|${productId}|${order.sellerId ?? ""}`;
    const s = satirlar.get(anahtar) ?? {
      anahtar,
      doktorAdi: order.doctor.fullName,
      urunAdi: product.name,
      saticiAdi: order.seller?.name ?? null,
      sevk: 0,
      iade: 0,
      net: 0,
    };
    s[alan] += k.quantity;
    s.net = s.sevk - s.iade;
    satirlar.set(anahtar, s);
  };
  sevkler.forEach((k) => ekle(k, "sevk"));
  iadeler.forEach((k) => ekle(k, "iade"));
  return [...satirlar.values()].sort(
    (a, b) => a.doktorAdi.localeCompare(b.doktorAdi, "tr") || a.urunAdi.localeCompare(b.urunAdi, "tr")
  );
}

/** Süzgeç seçenekleri; satıcıda doktorlar kapsamlıdır ve satıcı süzgeci yoktur. */
export async function numuneRaporuSecenekleri(kullanici: Kullanici) {
  const satici = saticiKisiti(kullanici, null) !== null;
  const [doktorlar, urunler, saticilar] = await Promise.all([
    prisma.doctor.findMany({ where: kapsamliDoktorlariGetir(kullanici), orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    satici ? [] : prisma.user.findMany({ where: { role: "SATICI" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return {
    doktorlar: doktorlar.map((d) => ({ id: d.id, ad: d.fullName })),
    urunler: urunler.map((u) => ({ id: u.id, ad: u.name })),
    saticilar: saticilar.map((u) => ({ id: u.id, ad: u.name })),
  };
}
