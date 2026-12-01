import type { Role } from "@/generated/prisma/enums";
import { sert, yumusak, type Bildirim, type KuralKodu } from "@/lib/sonuc";
import { takvimYili, yerelGunAraligi } from "@/lib/zaman";

/**
 * Kongre kütüğünün saf kuralları (K-6 §(6), §(7); KARARLAR §5.24 (i)–(k)). Veritabanına dokunmaz: sayılar
 * `kongre.ts`'ten gelir, burada yalnız karşılaştırılır. Sistem uygunluk denetimi yapmaz; sınırlar yalnız "bizim
 * verdiğimiz" destek içindir — tüm firmaların toplamı (4) doğrulanamaz, ekranda sabit metindir (K-6 §(6)).
 */

/** Yönetmelik md. 21/2: aynı satış merkezinden yılda en çok 2 destek; dördün en çok 2'si yurt dışı. */
export const YILLIK_SINIR = 2;
export const YURTDISI_SINIR = 2;
/** md. 21/6: bildirim toplantıdan en az 15 gün önce. */
export const BILDIRIM_GUN = 15;

const GUN_MS = 86_400_000;

/**
 * Destek sayısının yılı: etkinliğin başlangıç gününün takvim yılı. `startDate` `date` kolonudur (UTC gece yarısı,
 * saat dilimi yok — E-1); bugünün yılı değil, etkinliğin yılı sayılır (Aralık'ta girilen Ocak toplantısı yeni yıla).
 */
export function etkinlikYili(startDate: Date): number {
  return startDate.getUTCFullYear();
}

/** "Bu yıl" — doktor bazlı görünümün varsayılan yılı; İstanbul gününden (E-1). */
export function buYil(an?: Date): number {
  return takvimYili(an);
}

/** `YYYY-AA-GG` → `date` kolonu değeri (UTC gece yarısı); takvimde olmayan gün `null`. */
export function gunCoz(metin: string): Date | null {
  const t = metin.trim();
  if (yerelGunAraligi(t) === null) return null;
  return new Date(`${t}T00:00:00Z`);
}

/** `date` kolonu → `YYYY-AA-GG` (form değeri). */
export function gunMetni(gun: Date): string {
  return gun.toISOString().slice(0, 10);
}

export type BildirimDurumu = "girilmedi" | "gec" | null;

/**
 * Bildirim rozeti (K-6 §(7)): tarih boşsa "girilmedi"; başlangıç ile bildirim arası 15 günden azsa "gec"; tam 15
 * gün ve üstü uyarı değildir. Yalnız bilgidir — hiçbir işlemi durdurmaz, sistem bildirim göndermez.
 */
export function bildirimDurumu(c: { startDate: Date; notificationDate: Date | null }): BildirimDurumu {
  if (c.notificationDate === null) return "girilmedi";
  const fark = (c.startDate.getTime() - c.notificationDate.getTime()) / GUN_MS;
  return fark < BILDIRIM_GUN ? "gec" : null;
}

export const BILDIRIM_METNI: Record<Exclude<BildirimDurumu, null>, string> = {
  girilmedi: "Bildirim girilmedi",
  gec: "Bildirim 15 günden geç",
};

/** Yeni katılımın sayıya etkisi: o yıl verilmiş destekler (iptal hariç) ve etkinliğin aktif katılımcısı. */
export type SinirGirdisi = {
  yil: number;
  yillik: number;
  yurtdisi: number;
  isAbroad: boolean;
  aktifKatilimci: number;
  quota: number | null;
};

/** Yeni kayıtla aşılan sınırlar; kural kodu ve metin parametreleri. Sıra: kontenjan, yıllık, yurt dışı. */
export function asilanSinirlar(g: SinirGirdisi): { kural: KuralKodu; parametreler: Record<string, number> }[] {
  const liste: { kural: KuralKodu; parametreler: Record<string, number> }[] = [];
  if (g.quota !== null && g.aktifKatilimci >= g.quota) liste.push({ kural: "KONGRE_KONTENJAN", parametreler: { kontenjan: g.quota } });
  if (g.yillik + 1 > YILLIK_SINIR) liste.push({ kural: "KONGRE_YILLIK_LIMIT", parametreler: { yil: g.yil, sayi: g.yillik, sinir: YILLIK_SINIR } });
  if (g.isAbroad && g.yurtdisi + 1 > YURTDISI_SINIR) {
    liste.push({ kural: "KONGRE_YURTDISI_LIMIT", parametreler: { yil: g.yil, sayi: g.yurtdisi, sinir: YURTDISI_SINIR } });
  }
  return liste;
}

/**
 * Aşılan sınırın bildirimi (§5.24 (j) — onay bloğu açılmaz): `OPERASYON`'a `SERT` (kayıt yok, "yalnız yönetici");
 * `YONETICI`'ye `YUMUSAK` — gerekçesiz gönderimde gerekçe diyaloğu açılır, gerekçeyle kayıt yapılır.
 */
export function sinirBildirimleri(asilan: ReturnType<typeof asilanSinirlar>, rol: Role): Bildirim[] {
  return asilan.map((a) => (rol === "YONETICI" ? yumusak(a.kural, a.parametreler) : sert(a.kural, { ...a.parametreler, yoneticiGerekir: 1 })));
}
