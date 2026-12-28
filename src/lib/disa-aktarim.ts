import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { sayilanBelgeler } from "@/lib/sayilan-belgeler";
import { hesaplaSatirTutarlari } from "@/lib/satir-tutarlari";
import { hesaplaStok } from "@/lib/stok";
import { bilgi, type Bildirim } from "@/lib/sonuc";
import { BRUT, MATRAH, SATIR_TABANI, tabanli } from "@/lib/taban";
import { ayAraligi, bugun, gunAraligi, gunEkle, takvimYili, yerelGunMetni } from "@/lib/zaman";
import { policy } from "@/lib/policy";
import { EKSIK_FATURA_BILGISI } from "@/lib/cari";

/**
 * Dışa aktarımın TEK yolu — K-4 §(2), D-5. Tek çağrı noktası listesinin 7. maddesi.
 * `calistirDisaAktarim(kod, parametreler)` → `{ kolonlar, satirlar }`; format katmanı
 * (`disa-aktarim-yazici.ts`) iş kavramı tanımaz.
 *
 * - Katalog kodda kapalıdır (D-5 §(1)); yedinci veri seti geliştirmedir.
 * - Dönem E-1'e bağlıdır (D-5 §(3)): aralık okuyanlar yarı açık `[baslangic, bitis)` alır,
 *   stok tek gün sonu itibarıyla okur, doktor listesi parametresizdir.
 * - Sipariş veri seti sayılan belgeler filtresinden geçer (A-5); tutarlar
 *   `hesaplaSatirTutarlari()`'ndan okunur (C-6). Cari hareket veri seti mutabakat içindir
 *   (C-2 §(2)): açılış ve vade farkı dahil bütün hareketler tipiyle çıkar — bakiye de
 *   bütün hareketlerden hesaplanır (K-2, X-11 §(6)).
 * - Tarih kolonları `YYYY-AA-GG` yerel gündür (E-1 §(8)); stok veri setinde tutar yoktur (C-2 §(4)).
 */

import { VERI_SETLERI, type VeriSeti } from "@/lib/disa-aktarim-katalog";
export { VERI_SETLERI, type VeriSeti };

export type Aralik = { baslangic: Date; bitis: Date };
export type DisaAktarimParametresi =
  | { kod: "CARI_HAREKET" | "TAHSILAT" | "SIPARIS" | "FATURA_HAZIRLIK"; aralik: Aralik }
  | { kod: "STOK"; tarih: Date }
  | { kod: "DOKTOR_LISTESI" };

export type KolonTipi = "metin" | "sayi" | "tarih";
/** `kod` yalnız şablonla eşlenen veri setinde (fatura hazırlık) doludur. */
export type Kolon = { baslik: string; tip: KolonTipi; kod?: FaturaKolonu };
/** Hücre: sayı kolonunda ondalık metin (`Decimal` istemciye/dosyaya `string` gider — X-5 §(6)). */
export type Hucre = string | null;
export type VeriSetiCiktisi = { kolonlar: Kolon[]; satirlar: Hucre[][] };

type Db = Prisma.TransactionClient | typeof prisma;

const metin = (baslik: string): Kolon => ({ baslik, tip: "metin" });
const sayi = (baslik: string): Kolon => ({ baslik, tip: "sayi" });
const tarih = (baslik: string): Kolon => ({ baslik, tip: "tarih" });
const gunKolonu = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null); // `date` kolonu, dilimsiz

const araliktaki = (a: Aralik) => ({ gte: a.baslangic, lt: a.bitis });

async function cariHareket(a: Aralik, db: Db): Promise<VeriSetiCiktisi> {
  const satirlar = await db.ledgerEntry.findMany({
    where: { createdAt: araliktaki(a) },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      createdAt: true,
      documentNo: true,
      type: true,
      direction: true,
      amount: true,
      dueDate: true,
      doctor: { select: { fullName: true, accountingCode: true } },
    },
  });
  return {
    kolonlar: [
      tarih("Tarih"),
      metin("Belge No"),
      metin("Cari"),
      metin("Cari Muhasebe Kodu"),
      metin("Hareket Tipi"),
      metin("Yön"),
      sayi(tabanli("Tutar", BRUT)),
      tarih("Vade"),
    ],
    satirlar: satirlar.map((h) => [
      yerelGunMetni(h.createdAt),
      h.documentNo,
      h.doctor.fullName,
      h.doctor.accountingCode,
      h.type,
      h.direction,
      h.amount.toFixed(2),
      gunKolonu(h.dueDate),
    ]),
  };
}

async function tahsilat(a: Aralik, db: Db): Promise<VeriSetiCiktisi> {
  // C-2 §(5): kasa defteri değildir — tahsilat hareket listesi. İptal edilen tahsilat durumuyla çıkar.
  const satirlar = await db.doctorPayment.findMany({
    where: { paidAt: araliktaki(a) },
    orderBy: [{ paidAt: "asc" }, { id: "asc" }],
    select: {
      paidAt: true,
      documentNo: true,
      amount: true,
      commissionRate: true,
      commissionAmount: true,
      referenceNo: true,
      status: true,
      doctor: { select: { fullName: true, accountingCode: true } },
      paymentMethod: { select: { name: true } },
    },
  });
  return {
    kolonlar: [
      tarih("Tarih"),
      metin("Belge No"),
      metin("Cari"),
      metin("Cari Muhasebe Kodu"),
      metin("Ödeme Yöntemi"),
      sayi(tabanli("Tutar", BRUT)),
      sayi("Komisyon Oranı (%)"),
      sayi("Komisyon Tutarı"),
      metin("Referans No"),
      metin("Durum"),
    ],
    satirlar: satirlar.map((p) => [
      yerelGunMetni(p.paidAt),
      p.documentNo,
      p.doctor.fullName,
      p.doctor.accountingCode,
      p.paymentMethod.name,
      p.amount.toFixed(2),
      p.commissionRate.toFixed(2),
      p.commissionAmount.toFixed(2),
      p.referenceNo,
      p.status,
    ]),
  };
}

async function siparis(a: Aralik, db: Db): Promise<VeriSetiCiktisi> {
  const siparisler = await db.order.findMany({
    where: { AND: [sayilanBelgeler.siparis, { orderDate: araliktaki(a) }] },
    orderBy: [{ orderDate: "asc" }, { id: "asc" }],
    select: {
      documentNo: true,
      orderDate: true,
      doctor: { select: { fullName: true } },
      seller: { select: { name: true } },
      items: {
        orderBy: { id: "asc" },
        select: {
          quantity: true,
          unitPrice: true,
          listPrice: true,
          vatRate: true,
          isFree: true,
          product: { select: { code: true, name: true } },
        },
      },
    },
  });
  const satirlar: Hucre[][] = [];
  for (const o of siparisler) {
    const { satirlar: tutarlar } = hesaplaSatirTutarlari(
      o.items.map((i) => ({
        birimFiyat: i.unitPrice,
        listeFiyat: i.listPrice,
        miktar: i.quantity,
        kdvOrani: i.vatRate,
        bedelsiz: i.isFree,
      }))
    );
    o.items.forEach((i, n) => {
      const t = tutarlar[n];
      satirlar.push([
        o.documentNo,
        yerelGunMetni(o.orderDate),
        o.doctor.fullName,
        o.seller?.name ?? null,
        i.product.code,
        i.product.name,
        String(i.quantity),
        i.unitPrice.toFixed(4),
        t.matrah.toFixed(2),
        i.vatRate.toFixed(2),
        t.kdvTutar.toFixed(2),
        t.toplam.toFixed(2),
        i.isFree ? "EVET" : "HAYIR", // C-6 §(8): bedelsiz satır ayrı işaretli ve KDV'siz
      ]);
    });
  }
  return {
    kolonlar: [
      metin("Belge No"),
      tarih("Tarih"),
      metin("Cari"),
      metin("Satıcı"),
      metin("Ürün Kodu"),
      metin("Ürün Adı"),
      sayi("Miktar"),
      sayi(tabanli("Birim Fiyat", MATRAH)),
      sayi(tabanli("Tutar", SATIR_TABANI.matrah)),
      sayi("KDV Oranı (%)"),
      sayi("KDV"),
      sayi(tabanli("Toplam", SATIR_TABANI.toplam)),
      metin("Bedelsiz"),
    ],
    satirlar,
  };
}

async function stok(gun: Date, db: Db): Promise<VeriSetiCiktisi> {
  // Nokta okuma: o günün İstanbul günü sonu itibarıyla (E-1 §(5)); miktarı sıfır olan satır çıkmaz.
  const [urunler, konumlar] = await Promise.all([
    db.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    db.stockLocation.findMany({ orderBy: [{ sortOrder: "asc" }, { code: "asc" }], select: { id: true, name: true } }),
  ]);
  const gunMetni = yerelGunMetni(gun);
  const satirlar: Hucre[][] = [];
  for (const u of urunler) {
    for (const k of konumlar) {
      const miktar = await hesaplaStok(u.id, k.id, gun, db);
      if (miktar !== 0) satirlar.push([u.code, u.name, k.name, String(miktar), gunMetni, "Bakiye", null, null, null, null]);
    }
  }

  // B-7 §(10), C-2 eki: DZL hareketleri ayrı işaretli, sebep kolonuyla. Kapsam: seçilen günün takvim
  // yılı başından gün sonuna kadar her düzeltme satırı (B-7 eki 20.10.2026 — yıl sonu envanteri).
  const duzeltmeler = await db.stockAdjustmentItem.findMany({
    where: {
      stockAdjustment: { createdAt: { gte: ayAraligi(takvimYili(gun), 1).baslangic, lt: gunAraligi(gun).bitis } },
    },
    orderBy: [{ stockAdjustment: { createdAt: "asc" } }, { stockAdjustment: { documentNo: "asc" } }, { id: "asc" }],
    select: {
      quantityDelta: true,
      note: true,
      product: { select: { code: true, name: true } },
      location: { select: { name: true } },
      reason: { select: { name: true } },
      stockAdjustment: { select: { documentNo: true, externalDocNo: true, createdAt: true } },
    },
  });
  for (const d of duzeltmeler) {
    satirlar.push([
      d.product.code,
      d.product.name,
      d.location.name,
      String(d.quantityDelta),
      yerelGunMetni(d.stockAdjustment.createdAt),
      "Düzeltme",
      d.reason.name,
      d.stockAdjustment.documentNo,
      d.stockAdjustment.externalDocNo,
      d.note,
    ]);
  }

  return {
    kolonlar: [
      metin("Ürün Kodu"),
      metin("Ürün Adı"),
      metin("Konum"),
      sayi("Miktar"),
      tarih("Tarih"),
      metin("Satır Tipi"),
      metin("Düzeltme Sebebi"),
      metin("Belge No"),
      metin("Tutanak No"),
      metin("Açıklama"),
    ],
    satirlar,
  };
}

async function doktorListesi(db: Db): Promise<VeriSetiCiktisi> {
  const doktorlar = await db.doctor.findMany({
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
    select: {
      accountClass: true,
      fullName: true,
      title: true,
      specialty: true,
      clinic: true,
      region: true,
      city: true,
      phoneNormalized: true,
      email: true,
      status: true,
      ownerSeller: { select: { name: true } },
      partyType: true,
      taxId: true,
      invoiceTitle: true,
      taxOffice: true,
      invoiceAddress: true,
      invoiceDistrict: true,
      invoiceCity: true,
      accountingCode: true,
    },
  });
  return {
    kolonlar: [
      metin("Hesap Sınıfı"),
      metin("Ad Soyad / Unvan"),
      metin("Ünvan"),
      metin("Branş"),
      metin("Klinik / Kurum"),
      metin("Bölge"),
      metin("Şehir"),
      metin("Telefon"),
      metin("E-posta"),
      metin("Durum"),
      metin("Sorumlu Satıcı"),
      metin("Cari Tipi"),
      metin("VKN / TCKN"),
      metin("Fatura Unvanı"),
      metin("Vergi Dairesi"),
      metin("Fatura Adresi"),
      metin("Fatura İlçe"),
      metin("Fatura İl"),
      metin("Muhasebe Kodu"),
    ],
    satirlar: doktorlar.map((d) => [
      d.accountClass,
      d.fullName,
      d.title,
      d.specialty,
      d.clinic,
      d.region,
      d.city,
      d.phoneNormalized,
      d.email,
      d.status,
      d.ownerSeller?.name ?? null,
      d.partyType,
      d.taxId,
      d.invoiceTitle,
      d.taxOffice,
      d.invoiceAddress,
      d.invoiceDistrict,
      d.invoiceCity,
      d.accountingCode,
    ]),
  };
}

// --- Fatura hazırlık — K-4 §(6) ------------------------------------------------------

/**
 * Fatura hazırlık veri setinin kolon kataloğu — kodda kapalı; şablon bunlardan seçer ve adlandırır.
 * Şablon tanımsızken dosyanın kendi düzenidir (KARARLAR §5.26).
 */
export const FATURA_KOLONLARI = {
  ISLEM_TIPI: metin("İşlem Tipi"),
  BELGE_TARIHI: tarih("Belge Tarihi"),
  BELGE_NO: metin("Belge No"),
  SEVK_TARIHI: tarih("Sevk Tarihi"),
  SEVK_BELGE_NO: metin("Sevk Belge No"),
  HARICI_IRSALIYE_NO: metin("Harici İrsaliye No"),
  SIPARIS_BELGE_NO: metin("Sipariş Belge No"),
  MUHASEBE_CARI_KODU: metin("Muhasebe Cari Kodu"),
  CARI_TIPI: metin("Cari Tipi"),
  VKN_TCKN: metin("VKN / TCKN"),
  FATURA_UNVANI: metin("Fatura Unvanı"),
  VERGI_DAIRESI: metin("Vergi Dairesi"),
  FATURA_ADRESI: metin("Fatura Adresi"),
  FATURA_ILCE: metin("Fatura İlçe"),
  FATURA_IL: metin("Fatura İl"),
  URUN_KODU: metin("Ürün Kodu"),
  URUN_ADI: metin("Ürün Adı"),
  MIKTAR: sayi("Miktar"),
  BIRIM_FIYAT: sayi(tabanli("Birim Fiyat", MATRAH)),
  KDV_ORANI: sayi("KDV Oranı (%)"),
  MATRAH: sayi(tabanli("Tutar", SATIR_TABANI.matrah)),
  KDV_TUTARI: sayi("KDV"),
  TOPLAM: sayi(tabanli("Toplam", SATIR_TABANI.toplam)),
} as const satisfies Record<string, Kolon>;
export type FaturaKolonu = keyof typeof FATURA_KOLONLARI;

/** `export.sablonTanimi` biçimi: entegratör şablonunun sütunları, sırasıyla (K-4 §(6)-b). */
export type FaturaSablonu = { sutunlar: { baslik: string; kaynak: FaturaKolonu }[] };

/** Fatura hazırlık süzgeci: dışa aktarımda tarih aralığı; Fatura Hazırlık Kartında tek sevkiyat (K-4 §(6)-k). */
type FaturaSuzgeci = Aralik | { sevkiyatId: string };

/** Satış ve iade satırının ortak okuması: fiyat sipariş satırından, muhatap A-13 alanlarından. */
const FATURA_SIPARIS_KALEMI = {
  unitPrice: true,
  listPrice: true,
  vatRate: true,
  product: { select: { code: true, name: true } },
  order: {
    select: {
      documentNo: true,
      doctor: {
        select: {
          accountingCode: true,
          partyType: true,
          taxId: true,
          invoiceTitle: true,
          taxOffice: true,
          invoiceAddress: true,
          invoiceDistrict: true,
          invoiceCity: true,
        },
      },
    },
  },
} satisfies Prisma.OrderItemSelect;

type FaturaBelgesi = Pick<
  Record<FaturaKolonu, Hucre>,
  "ISLEM_TIPI" | "BELGE_TARIHI" | "BELGE_NO" | "SEVK_TARIHI" | "SEVK_BELGE_NO" | "HARICI_IRSALIYE_NO"
>;
type FaturaKalemi = {
  orderItem: Prisma.OrderItemGetPayload<{ select: typeof FATURA_SIPARIS_KALEMI }>;
  quantity: number;
  vatRate: Prisma.Decimal;
};

/** Tek belgenin satırları: her belge kendi satırlarını yuvarlar (A-3 C-6 eki); belge toplamı = Σ satır (§(6)-f). */
function faturaSatirlari(belge: FaturaBelgesi, kalemler: readonly FaturaKalemi[]): Hucre[][] {
  const { satirlar: tutarlar } = hesaplaSatirTutarlari(
    kalemler.map((k) => ({
      birimFiyat: k.orderItem.unitPrice,
      listeFiyat: k.orderItem.listPrice,
      miktar: k.quantity,
      kdvOrani: k.vatRate,
    }))
  );
  return kalemler.map((k, n) => {
    const d = k.orderItem.order.doctor;
    const deger: Record<FaturaKolonu, Hucre> = {
      ...belge,
      SIPARIS_BELGE_NO: k.orderItem.order.documentNo,
      MUHASEBE_CARI_KODU: d.accountingCode,
      CARI_TIPI: d.partyType,
      VKN_TCKN: d.taxId,
      FATURA_UNVANI: d.invoiceTitle,
      VERGI_DAIRESI: d.taxOffice,
      FATURA_ADRESI: d.invoiceAddress,
      FATURA_ILCE: d.invoiceDistrict,
      FATURA_IL: d.invoiceCity,
      URUN_KODU: k.orderItem.product.code,
      URUN_ADI: k.orderItem.product.name,
      MIKTAR: String(k.quantity),
      BIRIM_FIYAT: k.orderItem.unitPrice.toFixed(4),
      KDV_ORANI: k.vatRate.toFixed(2),
      MATRAH: tutarlar[n].matrah.toFixed(2),
      KDV_TUTARI: tutarlar[n].kdvTutar.toFixed(2),
      TOPLAM: tutarlar[n].toplam.toFixed(2),
    };
    return (Object.keys(FATURA_KOLONLARI) as FaturaKolonu[]).map((kod) => deger[kod]);
  });
}

async function faturaHazirlik(a: FaturaSuzgeci, db: Db): Promise<VeriSetiCiktisi> {
  // Sevk günü `date` kolonudur; aralığın İstanbul günleri gün tarihine çevrilir (E-1 §(1)/(4)).
  const sevkSuzgeci: Prisma.ShipmentWhereInput =
    "sevkiyatId" in a ? { id: a.sevkiyatId } : { shippedOn: { gte: bugun(a.baslangic), lt: bugun(a.bitis) } };
  const satirlar = await db.shipmentItem.findMany({
    where: {
      AND: [sayilanBelgeler.sevkSatiri, { shipment: sevkSuzgeci }],
    },
    orderBy: [{ shipment: { shippedOn: "asc" } }, { shipment: { documentNo: "asc" } }, { id: "asc" }],
    select: {
      shipmentId: true,
      quantity: true,
      shipment: { select: { documentNo: true, shippedOn: true, externalDispatchNo: true } },
      orderItem: { select: FATURA_SIPARIS_KALEMI },
    },
  });
  const sevkiyatlar = new Map<string, typeof satirlar>();
  for (const s of satirlar) sevkiyatlar.set(s.shipmentId, [...(sevkiyatlar.get(s.shipmentId) ?? []), s]);
  const cikti = [...sevkiyatlar.values()].flatMap((grup) => {
    const { documentNo, shippedOn, externalDispatchNo } = grup[0].shipment;
    return faturaSatirlari(
      {
        ISLEM_TIPI: "Satış",
        BELGE_TARIHI: gunKolonu(shippedOn),
        BELGE_NO: documentNo,
        SEVK_TARIHI: gunKolonu(shippedOn),
        SEVK_BELGE_NO: documentNo,
        HARICI_IRSALIYE_NO: externalDispatchNo,
      },
      grup.map((s) => ({ ...s, vatRate: s.orderItem.vatRate }))
    );
  });
  // Kart tek sevkiyatlıktır; iade sevkiyata bağlı olmadığından yalnız dönem dosyasında çıkar (K-4-8).
  if (!("sevkiyatId" in a)) cikti.push(...(await faturaIadeleri(a, db)));
  return {
    kolonlar: (Object.entries(FATURA_KOLONLARI) as [FaturaKolonu, Kolon][]).map(([kod, k]) => ({ ...k, kod })),
    satirlar: cikti,
  };
}

/**
 * Dönemin iadeleri (KARARLAR §5.26): artı tutarla, `İade` işlem tipiyle. İade sipariş satırına bağlıdır; hangi
 * sevkiyatın iade edildiği bilinmez, sevkiyat alanları boş kalır.
 */
async function faturaIadeleri(a: Aralik, db: Db): Promise<Hucre[][]> {
  const satirlar = await db.returnNoteItem.findMany({
    where: { AND: [sayilanBelgeler.iadeSatiri, { returnNote: { createdAt: araliktaki(a) } }] },
    orderBy: [{ returnNote: { createdAt: "asc" } }, { returnNote: { documentNo: "asc" } }, { id: "asc" }],
    select: {
      returnNoteId: true,
      quantity: true,
      vatRate: true,
      returnNote: { select: { documentNo: true, createdAt: true } },
      orderItem: { select: FATURA_SIPARIS_KALEMI },
    },
  });
  const iadeler = new Map<string, typeof satirlar>();
  for (const s of satirlar) iadeler.set(s.returnNoteId, [...(iadeler.get(s.returnNoteId) ?? []), s]);
  return [...iadeler.values()].flatMap((grup) =>
    faturaSatirlari(
      {
        ISLEM_TIPI: "İade",
        BELGE_TARIHI: yerelGunMetni(grup[0].returnNote.createdAt),
        BELGE_NO: grup[0].returnNote.documentNo,
        SEVK_TARIHI: null,
        SEVK_BELGE_NO: null,
        HARICI_IRSALIYE_NO: null,
      },
      grup
    )
  );
}

export type FaturaKartiKdv = { oran: string; matrah: string; kdv: string; toplam: string };
export type FaturaKarti = {
  veri: VeriSetiCiktisi;
  kdvKirilimi: FaturaKartiKdv[];
  /** Belge toplamı = Σ satır (K-4 §(6)-f). */
  toplam: { matrah: string; kdv: string; toplam: string };
  /** Sevkiyattaki bedelsiz satır sayısı; bunlar faturaya girmez, yalnız not düşülür. */
  bedelsizSatir: number;
  eksikFaturaBilgisi: Bildirim | null;
  geriyeDonuk: Bildirim | null;
};

/**
 * Fatura Hazırlık Kartı verisi (K-4 §(6)-k): `faturaHazirlik`'in tek sevkiyat süzgeciyle çalışan hâli;
 * ikinci hesap yolu yoktur. Dosya üretmez, `ExportLog`'a yazmaz, `sablonTanimi`'na bakmaz.
 * Sayılan belgeler süzgecinden geçmeyen (iptal edilmiş vb.) sevkiyatta satır yoktur.
 */
export async function faturaKartiVerisi(sevkiyatId: string, db: Db = prisma): Promise<FaturaKarti> {
  const veri = await faturaHazirlik({ sevkiyatId }, db);
  const k = (kod: FaturaKolonu) => veri.kolonlar.findIndex((c) => c.kod === kod);
  const [iOran, iMatrah] = [k("KDV_ORANI"), k("MATRAH")];
  // Kırılım satır tutarlarının oran bazında toplamıdır; yeni yuvarlama yoktur (satır tutarı ×1 → aynı).
  const girdi = (r: Hucre[]) => ({ birimFiyat: r[iMatrah]!, listeFiyat: r[iMatrah]!, miktar: 1, kdvOrani: r[iOran]! });
  const oranlar = [...new Set(veri.satirlar.map((r) => r[iOran]!))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const kdvKirilimi = oranlar.map((oran) => {
    const { toplam } = hesaplaSatirTutarlari(veri.satirlar.filter((r) => r[iOran] === oran).map(girdi));
    return { oran, matrah: toplam.matrah.toFixed(2), kdv: toplam.kdvTutar.toFixed(2), toplam: toplam.toplam.toFixed(2) };
  });
  const { toplam } = hesaplaSatirTutarlari(veri.satirlar.map(girdi));
  const sevk = await db.shipment.findUnique({ where: { id: sevkiyatId }, select: { order: { select: { doctorId: true } } } });
  const eksik = sevk
    ? await db.doctor.count({ where: { AND: [{ id: sevk.order.doctorId }, EKSIK_FATURA_BILGISI] } })
    : 0;
  return {
    veri,
    kdvKirilimi,
    toplam: { matrah: toplam.matrah.toFixed(2), kdv: toplam.kdvTutar.toFixed(2), toplam: toplam.toplam.toFixed(2) },
    // Bedelsiz satır veri setine girmez (A-2); kartta yalnız sayısı not düşülür.
    bedelsizSatir: await db.shipmentItem.count({ where: { shipmentId: sevkiyatId, orderItem: { isFree: true } } }),
    eksikFaturaBilgisi: eksik > 0 ? bilgi("EKSIK_FATURA_BILGISI", { sayi: eksik }) : null,
    geriyeDonuk: faturaGeriyeDonukUyarisi(veri),
  };
}

/**
 * Şablon görünümü değiştirir, içeriği değil (K-4 §(3)/(6)-b): şablonun sütunları sırasıyla, kendi
 * başlıklarıyla yazılır; kaynak kolonun tipi korunur.
 */
export function sablonUygula(c: VeriSetiCiktisi, sablon: FaturaSablonu): VeriSetiCiktisi {
  const sira = sablon.sutunlar.map((s) => c.kolonlar.findIndex((k) => k.kod === s.kaynak));
  return {
    kolonlar: sablon.sutunlar.map((s, i) => ({ baslik: s.baslik, tip: c.kolonlar[sira[i]].tip })),
    satirlar: c.satirlar.map((r) => sira.map((i) => r[i])),
  };
}

/**
 * K-4 §(6)-d: e-Fatura geriye dönük en fazla `export.faturaGeriyeDonukUyariGun` gün düzenlenir.
 * Sevk günü bugünden bu kadar günden eskiyse `BILGI` — engellenmez, `OnayBlogu` yok. Takvim günüyle sayılır;
 * iade satırında sevk günü yoktur, sayılmaz.
 */
export function faturaGeriyeDonukUyarisi(
  c: VeriSetiCiktisi,
  gun: Date = bugun(),
  sinir: number = policy.export.faturaGeriyeDonukUyariGun
): Bildirim | null {
  const i = c.kolonlar.findIndex((k) => k.kod === "SEVK_TARIHI");
  const esik = gunKolonu(gunEkle(gun, -sinir))!;
  const adet = c.satirlar.filter((r) => r[i] !== null && r[i]! < esik).length;
  return adet > 0 ? bilgi("FATURA_GERIYE_DONUK", { adet, gun: sinir }) : null;
}

/** Fatura hazırlık dosyasında satırı olan cariler: dönemde sevk ya da iade satırı. */
const faturaMuhataplari = (a: Aralik): Prisma.DoctorWhereInput => {
  const sevk = { AND: [sayilanBelgeler.sevkSatiri, { shipment: { shippedOn: { gte: bugun(a.baslangic), lt: bugun(a.bitis) } } }] };
  const iade = { AND: [sayilanBelgeler.iadeSatiri, { returnNote: { createdAt: araliktaki(a) } }] };
  return { orders: { some: { items: { some: { OR: [{ shipmentItems: { some: sevk } }, { returnItems: { some: iade } }] } } } } };
};

/** K-4-7: muhasebe cari kodu boş muhatap sayısı (`BILGI`, engellemez) — KARARLAR §5.26. */
export async function eksikMuhasebeKoduUyarisi(a: Aralik, db: Db = prisma): Promise<Bildirim | null> {
  const sayi = await db.doctor.count({ where: { AND: [faturaMuhataplari(a), { accountingCode: null }] } });
  return sayi > 0 ? bilgi("MUHASEBE_KODU_EKSIK", { sayi }) : null;
}

/**
 * A-13 §(5): dışa aktarım çıktısında eksik fatura bilgisi uyarısı (`BILGI`, engellemez). Doktor
 * listesinde bütün cariler; fatura hazırlıkta aralıkta sevk ya da iade satırı olan muhataplar sayılır.
 * Tanım `EKSIK_FATURA_BILGISI`'dir (`cari.ts`).
 */
export async function eksikFaturaBilgisiUyarisi(
  p: { kod: "DOKTOR_LISTESI" } | { kod: "FATURA_HAZIRLIK"; aralik: Aralik },
  db: Db = prisma
): Promise<Bildirim | null> {
  const kapsam = p.kod === "DOKTOR_LISTESI" ? {} : faturaMuhataplari(p.aralik);
  const sayi = await db.doctor.count({ where: { AND: [kapsam, EKSIK_FATURA_BILGISI] } });
  return sayi > 0 ? bilgi("EKSIK_FATURA_BILGISI", { sayi }) : null;
}

export async function calistirDisaAktarim(p: DisaAktarimParametresi, db: Db = prisma): Promise<VeriSetiCiktisi> {
  switch (p.kod) {
    case "CARI_HAREKET":
      return cariHareket(p.aralik, db);
    case "TAHSILAT":
      return tahsilat(p.aralik, db);
    case "SIPARIS":
      return siparis(p.aralik, db);
    case "STOK":
      return stok(p.tarih, db);
    case "DOKTOR_LISTESI":
      return doktorListesi(db);
    case "FATURA_HAZIRLIK":
      return faturaHazirlik(p.aralik, db);
  }
}
