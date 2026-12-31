/**
 * Dışa aktarım veri setlerinin kapalı kataloğu (D-5) — sunucu (`disa-aktarim.ts`, `disaAktar`) ve ekran aynı listeyi
 * okur. Saf modül: istemci bileşeni de içe aktarır. Cari takibi kapalıyken cari hareket ve tahsilat katalogda yoktur
 * (KARARLAR §5.26).
 */
import { modulAcikMi } from "@/lib/modul";

const HEPSI = ["CARI_HAREKET", "TAHSILAT", "SIPARIS", "STOK", "DOKTOR_LISTESI", "FATURA_HAZIRLIK"] as const;
export type VeriSeti = (typeof HEPSI)[number];

export const VERI_SETLERI: readonly VeriSeti[] = HEPSI.filter(
  (v) => (v !== "CARI_HAREKET" && v !== "TAHSILAT") || modulAcikMi("receivables")
);

/** Dönem isteyen (aralık okuyan) veri setleri — D-5 §(3). */
export const ARALIKLI: readonly VeriSeti[] = ["CARI_HAREKET", "TAHSILAT", "SIPARIS", "FATURA_HAZIRLIK"];
