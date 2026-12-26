import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { kalanMiktar } from "@/lib/siparis";
import { hesaplaStoklar, varsayilanDepoId } from "@/lib/stok";

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Kullanılabilir stok — tek çağrı noktası listesinin 13. maddesi (KARARLAR §(9) eki 26.12.2026, B-4-13):
 * varsayılan depo stoğu − `ONAYLI` ve `BEKLIYOR`/`HAZIRLANIYOR` siparişlerin kalanı. Onay bekleyen sipariş
 * iptal edilene kadar sayılır, teklif sayılmaz (A-5). Saklanmaz; yalnız bilgidir — stok ayırmaz, sipariş
 * engellemez. Eksi sonuç olduğu gibi döner. Konsinye stoğu katılmaz.
 */
export async function hesaplaKullanilabilirStok(
  urunIdler: readonly string[],
  db: Db = prisma
): Promise<Map<string, { stok: number; kullanilabilir: number }>> {
  const stoklar = await hesaplaStoklar(urunIdler, await varsayilanDepoId(db), undefined, db);
  const kalemler = await db.orderItem.findMany({
    where: {
      productId: { in: [...urunIdler] },
      order: { stage: "ONAYLI", status: { in: ["BEKLIYOR", "HAZIRLANIYOR"] } },
    },
    select: { productId: true, quantity: true, closedQuantity: true, shipmentItems: { select: { quantity: true } } },
  });
  const sonuc = new Map([...stoklar].map(([id, stok]) => [id, { stok, kullanilabilir: stok }]));
  for (const k of kalemler) sonuc.get(k.productId)!.kullanilabilir -= kalanMiktar(k);
  return sonuc;
}
