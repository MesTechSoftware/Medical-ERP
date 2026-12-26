import type { Prisma } from "@/generated/prisma/client";
import type { BlokIhlali } from "@/lib/onay-blogu";
import { policy } from "@/lib/policy";
import { sayilanBelgeler } from "@/lib/sayilan-belgeler";
import { ayAraligi, takvimAyi } from "@/lib/zaman";

/**
 * Numune sınırı (A-2 eki 26.12.2026, A-2-3): siparişte ürün başına ve doktor başına takvim ayında.
 * Aşan sipariş `BEDELSIZ_ONAYI` ister. Çağıran doktor satırını kilitlemiş olmalıdır — aylık sayım
 * kilit altında okunur, eşzamanlı iki sipariş sınırı birlikte aşamaz (ADR-008 sırası değişmez).
 */
export async function numuneSiniriIhlalleri(
  tx: Prisma.TransactionClient,
  doktorId: string,
  satirlar: readonly { urunId: string; urunAdi: string; adet: number }[]
): Promise<BlokIhlali[]> {
  if (satirlar.length === 0) return [];
  const { siparisteUrunSiniri, doktorAylikSiniri } = policy.numune;

  const urunler = new Map<string, { urunAdi: string; adet: number }>();
  for (const s of satirlar) {
    const toplam = (urunler.get(s.urunId)?.adet ?? 0) + s.adet;
    urunler.set(s.urunId, { urunAdi: s.urunAdi, adet: toplam });
  }
  const ihlaller: BlokIhlali[] = [...urunler.values()]
    .filter((u) => u.adet > siparisteUrunSiniri)
    .map((u) => ({
      kuralKodu: "BEDELSIZ_ONAYI",
      parametreler: { urun: u.urunAdi, sebep: "NUMUNE", sinir: "siparis", adet: u.adet, azami: siparisteUrunSiniri },
    }));

  const { yil, ay } = takvimAyi();
  const { baslangic, bitis } = ayAraligi(yil, ay);
  const onceki = await tx.orderItem.aggregate({
    where: {
      isFree: true,
      freeReason: "NUMUNE",
      order: { ...sayilanBelgeler.siparis, doctorId: doktorId, createdAt: { gte: baslangic, lt: bitis } },
    },
    _sum: { quantity: true, closedQuantity: true },
  });
  const aylik =
    (onceki._sum.quantity ?? 0) - (onceki._sum.closedQuantity ?? 0) + satirlar.reduce((t, s) => t + s.adet, 0);
  if (aylik > doktorAylikSiniri) {
    ihlaller.push({
      kuralKodu: "BEDELSIZ_ONAYI",
      parametreler: { sebep: "NUMUNE", sinir: "aylik", adet: aylik, azami: doktorAylikSiniri },
    });
  }
  return ihlaller;
}
