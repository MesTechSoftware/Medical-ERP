import type Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { AUDIT_ACTIONS, createAuditLog } from "@/lib/audit";
import { tabanAltiHatasi } from "@/lib/fiyat-listesi";
import { policy } from "@/lib/policy";
import { IsHatasi } from "@/lib/hata";
import { sert, type Bildirim } from "@/lib/sonuc";
import { birimFiyatPozitifMi, tabanAltiMi } from "@/lib/satir-tutarlari";
import { stokKilitle } from "@/lib/stok";
import { priceSchema } from "@/lib/validation";

/**
 * Ürün açma — ürün ekranı ve `URUN` içe aktarımının tek tanımı (X-16 §(1), ADR-006). Ürünün liste
 * fiyatı ürün tablosunda değil **varsayılan listenin** 1 adetlik süresiz satırındadır (X-10 §(5)).
 */
export type UrunGirdisi = {
  name: string;
  code: string;
  taxRateId: string;
  listPrice: string;
  /** En düşük satış fiyatı; boşsa sınır yoktur (A-10). */
  floorPrice: string;
  status: "AKTIF" | "PASIF";
};

export type DenetlenmisUrun = {
  veri: { name: string; code: string; taxRateId: string; floorPrice: Decimal | null; status: "AKTIF" | "PASIF" };
  listeFiyati: Decimal;
};

/** Satır kuralları; yazmaz. Ürün kodu tekildir (`URUN_KODU_KAYITLI`); dosya içi tekillik import'un küme kuralıdır. */
export async function urunAcmaDenetle(
  db: Prisma.TransactionClient,
  g: UrunGirdisi,
  haricId?: string
): Promise<{ hatalar: Bildirim[]; urun: DenetlenmisUrun | null }> {
  const name = g.name.trim();
  const code = g.code.trim();
  const fiyat = priceSchema.safeParse(g.listPrice);
  const taban = g.floorPrice.trim() ? priceSchema.safeParse(g.floorPrice) : null;
  const tabanGecerli = !taban || (taban.success && birimFiyatPozitifMi(taban.data));
  const hatalar: Bildirim[] = [
    ...(tabanGecerli ? [] : [sert("GECERSIZ_TUTAR", {}, "floorPrice")]),
    ...(name ? [] : [sert("ALAN_ZORUNLU", {}, "name")]),
    ...(code ? [] : [sert("ALAN_ZORUNLU", {}, "code")]),
    ...(fiyat.success ? [] : [sert("GECERSIZ_TUTAR", {}, "listPrice")]),
    ...(g.taxRateId ? [] : [sert("ALAN_ZORUNLU", {}, "taxRateId")]),
  ];
  if (tabanGecerli && taban?.data && fiyat.success && tabanAltiMi(fiyat.data, taban.data)) {
    hatalar.push(tabanAltiHatasi(taban.data, "listPrice"));
  }
  if (g.taxRateId && !(await db.taxRate.findUnique({ where: { id: g.taxRateId }, select: { id: true } }))) {
    hatalar.push(sert("VERGI_ORANI_BULUNAMADI", {}, "taxRateId"));
  }
  if (code) {
    const ayni = await db.product.findUnique({ where: { code }, select: { id: true } });
    if (ayni && ayni.id !== haricId) hatalar.push(sert("URUN_KODU_KAYITLI", {}, "code"));
  }
  if (hatalar.length > 0 || !fiyat.success) return { hatalar, urun: null };
  const floorPrice = taban?.data ?? null;
  return { hatalar, urun: { veri: { name, code, taxRateId: g.taxRateId, floorPrice, status: g.status }, listeFiyati: fiyat.data } };
}

/** Varsayılan listenin 1 adetlik süresiz satırını yazar ya da günceller (X-10 §(5)). Ürünün hiçbir liste satırı en düşük satış fiyatının altında kalamaz (A-10-6). */
export async function varsayilanListeFiyatiYaz(
  tx: Prisma.TransactionClient,
  productId: string,
  listPrice: Decimal,
  partiId?: string
) {
  const liste = await tx.priceList.findUnique({
    where: { code: policy.pricing.varsayilanFiyatListesiKodu },
    select: { id: true },
  });
  if (!liste) throw new Error("Varsayılan fiyat listesi tanımlı değil.");
  const satir = await tx.priceListItem.findFirst({
    where: { priceListId: liste.id, productId, minQuantity: 1, validFrom: null, validTo: null },
    select: { id: true },
  });
  const { floorPrice } = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { floorPrice: true } });
  if (floorPrice) {
    if (tabanAltiMi(listPrice, floorPrice)) throw new IsHatasi([tabanAltiHatasi(floorPrice, "listPrice")]);
    const dusuk = await tx.priceListItem.findFirst({
      where: { productId, listPrice: { lt: floorPrice }, ...(satir ? { id: { not: satir.id } } : {}) },
      orderBy: { listPrice: "asc" },
      select: { listPrice: true, priceList: { select: { name: true } } },
    });
    if (dusuk) {
      throw new IsHatasi([sert("TABAN_LISTE_FIYATINI_ASIYOR", { liste: dusuk.priceList.name, fiyat: dusuk.listPrice.toString() }, "floorPrice")]);
    }
  }
  if (satir) await tx.priceListItem.update({ where: { id: satir.id }, data: { listPrice } });
  else await tx.priceListItem.create({ data: { priceListId: liste.id, productId, listPrice, importBatchId: partiId ?? null } });
}

export async function urunAcmaYaz(
  tx: Prisma.TransactionClient,
  u: DenetlenmisUrun,
  yapan: { id: string; partiId?: string }
): Promise<{ id: string }> {
  const p = await tx.product.create({ data: { ...u.veri, importBatchId: yapan.partiId ?? null } });
  await varsayilanListeFiyatiYaz(tx, p.id, u.listeFiyati, yapan.partiId);
  await createAuditLog(
    { actorId: yapan.id, action: AUDIT_ACTIONS.PRODUCT_CREATE, entityType: "Product", entityId: p.id, after: { ...p, listPrice: u.listeFiyati } },
    tx
  );
  return { id: p.id };
}

/**
 * Ürün silme (C-3 §(1), Ü-39). Stok hareketi ya da sipariş kalemi olan ürün silinmez (sert red);
 * stok hareketi hiçbir koşulda silinmez. Ürün kilidi sıra gereği ilk alınır (ADR-012); fiyat satırları
 * ve ürün tek transaction'da silinir, denetime yazılır.
 */
export async function urunSil(tx: Prisma.TransactionClient, id: string, actorId: string): Promise<void> {
  await stokKilitle(tx, [id]);
  const urun = await tx.product.findUnique({ where: { id } });
  if (!urun) throw new IsHatasi([sert("URUN_BULUNAMADI")]);
  const [hareket, kalem] = await Promise.all([
    tx.stockMovement.count({ where: { productId: id } }),
    tx.orderItem.count({ where: { productId: id } }),
  ]);
  if (hareket > 0 || kalem > 0) throw new IsHatasi([sert("URUN_SIPARISTE_KULLANILDI")]);
  await tx.priceListItem.deleteMany({ where: { productId: id } });
  await tx.product.delete({ where: { id } });
  await createAuditLog({ actorId, action: AUDIT_ACTIONS.PRODUCT_DELETE, entityType: "Product", entityId: id, before: urun }, tx);
}
