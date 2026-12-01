import type { OrderStatus } from "@/generated/prisma/enums";
import { aralikEtiketi, gun, ilk, kimlik, secenek, type Parametreler } from "@/lib/liste/parametreler";
import { sinifCoz, sinifEtiketi, type HesapSinifi } from "@/lib/liste/sinif";
import { yerelGunMetni } from "@/lib/zaman";

/**
 * Sipariş listesinin süzgeci (spec Ü-23 §3.3); adres çubuğunda durur. Geçersiz değer yok sayılır.
 * `durum` onaylı siparişin durumudur; `TEKLIF` aşamadır (A-5). Eski `status` adresi `durum` gibi
 * okunur (dashboard bağlantısı, yer imleri). Günler İstanbul günüdür; aralığa çevirme `sorgu.ts`'te.
 * Hesap sınıfı süzgeci Cariler'le ortaktır (`liste/sinif.ts`, KARARLAR §5.24 (a)). Saf modül.
 */

export type SiparisDurumu = OrderStatus | "TEKLIF";

export type SiparisSuzgeci = {
  durum: SiparisDurumu | null;
  baslangic: string | null;
  bitis: string | null;
  /** Carinin hesap sınıfı (X-8). `BAYI` iken satıcı süzgeci uygulanmaz — bayi siparişi satıcısızdır (X-8-3). */
  sinif: HesapSinifi | null;
  /** Siparişin satıcısının kimliği. */
  satici: string | null;
  q: string | null;
};

export const BOS_SUZGEC: SiparisSuzgeci = { durum: null, baslangic: null, bitis: null, sinif: null, satici: null, q: null };

/**
 * Eski "Satıcısız (bayi)" seçeneğinin adres değeri: `?satici=yok` Bayiler süzgeci olarak çözülür (KARARLAR §5.24 (b)).
 * Doktor siparişi daima satıcılı olduğundan (X-8-3) iki süzgeç aynı satırları verir.
 */
const ESKI_SATICISIZ = "yok";

const METIN_SINIRI = 100;

/** Sekme sırası ve etiketleri — durum rozetiyle (`StatusBadge`) aynı metin; KPI kartları da buradan okur. */
export const DURUMLAR: readonly { kod: SiparisDurumu; etiket: string }[] = [
  { kod: "BEKLIYOR", etiket: "Bekliyor" },
  { kod: "HAZIRLANIYOR", etiket: "Hazırlanıyor" },
  { kod: "KARGOLANDI", etiket: "Kargolandı" },
  { kod: "TESLIM_EDILDI", etiket: "Teslim Edildi" },
  { kod: "IPTAL", etiket: "İptal Edildi" },
];
const DURUM_KODLARI = DURUMLAR.map((d) => d.kod);

export type { Parametreler };

/**
 * Listenin ekranı: yönetici `/orders` (bütün siparişler), satıcı `/my-orders` (yalnız kendi siparişleri,
 * X-13 — kapsam sorgudadır, `sorgu.ts`). Adres üreticileri bu yolu yazar; varsayılan yönetici ekranıdır.
 */
export type SiparisYolu = "/orders" | "/my-orders";

/**
 * Sorguların kapsamı (X-13): bütün siparişler (yönetici ekranları) ya da bir satıcının kendi siparişleri
 * (Siparişlerim). Zorunludur ve açıkça seçilir — unutulan ya da boş bir kimlik "herkes"e düşmesin.
 */
export type SiparisKapsami = { tur: "tum" } | { tur: "satici"; saticiId: string };
export const TUM_SIPARISLER: SiparisKapsami = { tur: "tum" };

/** Kapsamın sipariş koşulu; satıcı kapsamında `sellerId` eşitliği. */
export function kapsamKosulu(k: SiparisKapsami): { sellerId?: string } {
  return k.tur === "satici" ? { sellerId: k.saticiId } : {};
}

export function suzgecCoz(p: Parametreler): { suzgec: SiparisSuzgeci; detay: string | null } {
  let baslangic = gun(ilk(p, "baslangic"));
  let bitis = gun(ilk(p, "bitis"));
  if (baslangic !== null && bitis !== null && bitis < baslangic) [baslangic, bitis] = [bitis, baslangic];
  const q = (ilk(p, "q") ?? "").trim().slice(0, METIN_SINIRI);
  const ham = ilk(p, "satici");
  const sinif = ham === ESKI_SATICISIZ ? "BAYI" : sinifCoz(p);
  return {
    suzgec: {
      durum: secenek(ilk(p, "durum") ?? ilk(p, "status"), DURUM_KODLARI),
      baslangic,
      bitis,
      sinif,
      satici: sinif === "BAYI" || ham === ESKI_SATICISIZ ? null : kimlik(ham),
      q: q === "" ? null : q,
    },
    detay: kimlik(ilk(p, "detay")),
  };
}

/** Süzgeci koruyan liste adresi; sayfa, sayfa boyu ve panel isteğe bağlı. */
export function siparisAdresi(
  s: SiparisSuzgeci,
  ek: { page?: number; per?: number; detay?: string } = {},
  yol: SiparisYolu = "/orders"
): string {
  const p = new URLSearchParams();
  if (s.durum) p.set("durum", s.durum);
  if (s.baslangic) p.set("baslangic", s.baslangic);
  if (s.bitis) p.set("bitis", s.bitis);
  if (s.sinif) p.set("sinif", s.sinif);
  if (s.satici) p.set("satici", s.satici);
  if (s.q) p.set("q", s.q);
  if (ek.page !== undefined && ek.page > 1) p.set("page", String(ek.page));
  if (ek.per !== undefined) p.set("per", String(ek.per));
  if (ek.detay !== undefined) p.set("detay", ek.detay);
  const q = p.toString();
  return q ? `${yol}?${q}` : yol;
}

/** Sekme sayıları: her durum o sekmenin satır sayısı; `tumu` teklifleri de içerir (A-5-8). */
export type SekmeSayilari = Record<OrderStatus, number> & { tumu: number };

/**
 * Durum sekmeleri: yalnız `durum`'u yazar, öbür süzgeçleri korur; sayfa düşer. `sayilar` verilirse her
 * sekme kendi satır sayısını taşır.
 */
export function hizliSekmeler(
  s: SiparisSuzgeci,
  yol: SiparisYolu = "/orders",
  sayilar?: SekmeSayilari
): readonly { etiket: string; adres: string; etkin: boolean; sayi?: number }[] {
  return [{ kod: null, etiket: "Tümü" }, ...DURUMLAR].map((d) => ({
    etiket: d.etiket,
    adres: siparisAdresi({ ...s, durum: d.kod }, {}, yol),
    etkin: s.durum === d.kod,
    ...(sayilar ? { sayi: d.kod === null ? sayilar.tumu : sayilar[d.kod as OrderStatus] } : {}),
  }));
}

/** Sekme sayılarının dönemi: tarih süzgeci varsa o aralık, yoksa listenin tamamı. */
export function donemEtiketi(s: SiparisSuzgeci): string {
  return s.baslangic || s.bitis ? aralikEtiketi(s.baslangic, s.bitis) : "Tüm zamanlar";
}

/** Durum kartının adresi: kartın saydığı aralığı yazar, satır sayısı kartla aynı olur (A-5-8). */
export function kartAdresi(durum: OrderStatus, a: { baslangic: string | null; bitis: string | null }, yol: SiparisYolu = "/orders"): string {
  return siparisAdresi({ ...BOS_SUZGEC, durum, baslangic: a.baslangic, bitis: a.bitis }, {}, yol);
}

/**
 * Dashboard "Sipariş durumları" diliminin adresi: dashboard aralığını (yarı açık, an) İstanbul günlerine
 * çevirir — bitiş dışlayıcı olduğundan son gün `bitis − 1 ms`'nin günüdür. Sayı listeyle aynıdır (A-5-8).
 */
export function dagilimAdresi(durum: OrderStatus, aralik: { baslangic: Date; bitis: Date }): string {
  const son = new Date(Math.max(aralik.baslangic.getTime(), aralik.bitis.getTime() - 1));
  return kartAdresi(durum, { baslangic: yerelGunMetni(aralik.baslangic), bitis: yerelGunMetni(son) });
}

type Anahtar = "durum" | "tarih" | "sinif" | "satici" | "q";

/** Etkin süzgeçlerin etiketleri, her biri o alanı düşüren adresle; adı bilinmeyen satıcı etiketlenmez. */
export function etkinSuzgecler(
  s: SiparisSuzgeci,
  saticiAdi: (id: string) => string | undefined,
  yol: SiparisYolu = "/orders"
): { anahtar: Anahtar; etiket: string; kaldirAdresi: string }[] {
  const liste: { anahtar: Anahtar; etiket: string; kaldirAdresi: string }[] = [];
  const adres = (d: SiparisSuzgeci) => siparisAdresi(d, {}, yol);
  if (s.durum) {
    const etiket = DURUMLAR.find((d) => d.kod === s.durum)!.etiket;
    liste.push({ anahtar: "durum", etiket: `Durum: ${etiket}`, kaldirAdresi: adres({ ...s, durum: null }) });
  }
  if (s.baslangic || s.bitis) {
    liste.push({
      anahtar: "tarih",
      etiket: `Tarih: ${aralikEtiketi(s.baslangic, s.bitis)}`,
      kaldirAdresi: adres({ ...s, baslangic: null, bitis: null }),
    });
  }
  if (s.sinif) liste.push({ anahtar: "sinif", etiket: sinifEtiketi(s.sinif), kaldirAdresi: adres({ ...s, sinif: null }) });
  const ad = s.satici ? saticiAdi(s.satici) : undefined;
  if (ad !== undefined) {
    liste.push({ anahtar: "satici", etiket: `Satıcı: ${ad}`, kaldirAdresi: adres({ ...s, satici: null }) });
  }
  if (s.q) liste.push({ anahtar: "q", etiket: `Ara: ${s.q}`, kaldirAdresi: adres({ ...s, q: null }) });
  return liste;
}

/** Sonuç boşken gösterilecek açıklamanın türü. */
export function bosDurum(s: SiparisSuzgeci): "hic-kayit" | "suzgecli" {
  return s.durum || s.baslangic || s.bitis || s.sinif || s.satici || s.q ? "suzgecli" : "hic-kayit";
}
