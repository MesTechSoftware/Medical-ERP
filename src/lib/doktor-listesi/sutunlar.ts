/**
 * Cari listesinin gizlenebilir sütunları ve tercih çerezinin biçimi (spec Ü-18 §3.4). Ad Soyad ve
 * seçim kutusu burada yoktur — gizlenemez. Biçim `liste/sutunlar.ts`'tedir. Saf modül.
 */

import type { SutunTanimi } from "@/lib/liste/sutunlar";
import { modulAcikMi } from "@/lib/modul";

export type SutunAnahtari = "klinik" | "telefon" | "satici" | "siparis" | "sonSiparis" | "bakiye" | "durum";
/** Bayiler'in sütunları (X-8-12). */
export type BayiSutunAnahtari = "bolge" | "telefon" | "fiyatListesi" | "siparis" | "sonSiparis" | "bakiye" | "durum";

/** Cari takibi kapalıyken Bakiye sütunu yoktur (KARARLAR §5.26). */
const bakiyeSuz = <T extends SutunTanimi<string>>(sutunlar: readonly T[]) =>
  sutunlar.filter((s) => s.anahtar !== "bakiye" || modulAcikMi("receivables"));

/** Tablo sırası. */
export const SUTUNLAR: readonly SutunTanimi<SutunAnahtari>[] = bakiyeSuz<SutunTanimi<SutunAnahtari>>([
  { anahtar: "klinik", baslik: "Klinik / Bölge" },
  { anahtar: "telefon", baslik: "Telefon" },
  { anahtar: "satici", baslik: "Sorumlu Satıcı" },
  { anahtar: "siparis", baslik: "Sipariş" },
  { anahtar: "sonSiparis", baslik: "Son Sipariş" },
  { anahtar: "bakiye", baslik: "Bakiye" },
  { anahtar: "durum", baslik: "Durum" },
]);

export const SUTUN_CEREZI = "doktor-sutunlar";

/** Doktorlarım (satıcı, Ü-32): sorumlu satıcı sütunu yoktur (hepsi kendisinin). Tercih ayrı çerezde, kendi yolunda. */
export const SATICI_SUTUNLARI: readonly SutunTanimi<SutunAnahtari>[] = SUTUNLAR.filter((s) => s.anahtar !== "satici");
export const SATICI_SUTUN_CEREZI = "doktorlarim-sutunlar";


/**
 * Bayiler (§5.25 (d), X-8-12): klinik ve sorumlu satıcı yoktur; şehir/bölge ve fiyat listesi vardır. Tercih ayrı çerezde.
 */
export const BAYI_SUTUNLARI: readonly SutunTanimi<BayiSutunAnahtari>[] = bakiyeSuz<SutunTanimi<BayiSutunAnahtari>>([
  { anahtar: "bolge", baslik: "Şehir / Bölge" },
  { anahtar: "telefon", baslik: "Telefon" },
  { anahtar: "fiyatListesi", baslik: "Fiyat Listesi" },
  { anahtar: "siparis", baslik: "Sipariş" },
  { anahtar: "sonSiparis", baslik: "Son Sipariş" },
  { anahtar: "bakiye", baslik: "Bakiye" },
  { anahtar: "durum", baslik: "Durum" },
]);
export const BAYI_SUTUN_CEREZI = "bayi-sutunlar";
