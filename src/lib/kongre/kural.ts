import type { Role } from "@/generated/prisma/enums";
import { sert, yumusak, type Bildirim, type KuralKodu } from "@/lib/sonuc";
import { bugun, simdi, takvimYili, yerelGunAraligi } from "@/lib/zaman";

/**
 * Kongrelerin saf kuralları (K-6 §(6); KARARLAR §5.24, §5.25 (l)). Veritabanına dokunmaz: sayılar `kongre.ts`'ten
 * gelir, burada yalnız karşılaştırılır. Sistem uygunluk denetimi yapmaz; yıllık / yurt dışı destek sınırı ve bildirim
 * uyarısı yoktur (§5.25 (l)) — yalnız kongrenin kontenjanı operasyonel sınırdır.
 */

/**
 * Katılım sayısının yılı: kongrenin başlangıç gününün takvim yılı. `startDate` `date` kolonudur (UTC gece yarısı,
 * saat dilimi yok — E-1); bugünün yılı değil, kongrenin yılı sayılır (Aralık'ta girilen Ocak kongresi yeni yıla).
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

export type KongreDurumu = "yaklasan" | "devam" | "tamamlandi";

export const DURUM_METNI: Record<KongreDurumu, string> = { yaklasan: "Yaklaşan", devam: "Devam ediyor", tamamlandi: "Tamamlandı" };

/**
 * Kongrenin durumu (KARARLAR §5.25 (o), K-6-10): saklanmaz, İstanbul gününden türetilir. `date` kolonları ve `bugun()`
 * aynı biçimdedir (UTC gece yarısı): başlangıç ve bitiş günü dahil "devam".
 */
export function kongreDurumu(c: { startDate: Date; endDate: Date }, gun: Date = bugun(simdi())): KongreDurumu {
  if (gun < c.startDate) return "yaklasan";
  return gun > c.endDate ? "tamamlandi" : "devam";
}

/** Yeni katılımın kontenjana etkisi: kongrenin aktif katılımcısı ve kontenjanı (boş: sınırsız). */
export type SinirGirdisi = { aktifKatilimci: number; quota: number | null };

/** Yeni kayıtla aşılan sınır: yalnız kontenjan (§5.25 (l)); kural kodu ve metin parametreleri. */
export function asilanSinirlar(g: SinirGirdisi): { kural: KuralKodu; parametreler: Record<string, number> }[] {
  return g.quota !== null && g.aktifKatilimci >= g.quota ? [{ kural: "KONGRE_KONTENJAN", parametreler: { kontenjan: g.quota } }] : [];
}

/**
 * Dolu kontenjanın bildirimi (§5.24 (j) deseni, §5.25 (l) — onay bloğu açılmaz): `OPERASYON`'a `SERT` (kayıt yok, "yalnız yönetici");
 * `YONETICI`'ye `YUMUSAK` — gerekçesiz gönderimde gerekçe diyaloğu açılır, gerekçeyle kayıt yapılır.
 */
export function sinirBildirimleri(asilan: ReturnType<typeof asilanSinirlar>, rol: Role): Bildirim[] {
  return asilan.map((a) => (rol === "YONETICI" ? yumusak(a.kural, a.parametreler) : sert(a.kural, { ...a.parametreler, yoneticiGerekir: 1 })));
}
