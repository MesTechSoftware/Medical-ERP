/**
 * Yedek saklama süreleri (KARARLAR §1.6(3)): 14 gün + 8 hafta + 12 ay. Silinecek dosya adlarını döner; silmez.
 *
 * Yedek alınmış son 14 günün bütün dosyaları kalır (migration öncesi elle alınan dahil); ayrıca yedek alınmış son
 * 8 haftanın ve 12 ayın en yeni dosyası kalır. Alınmamış gün sayılmaz: yedek durursa eskiler erken silinmez.
 * Şifreli yedek adına uymayan dosya asla listelenmez.
 */
const AD = /^backup-(\d{4})-(\d{2})-(\d{2})-\d{2}-\d{2}\.dump\.age$/;
const GUN = 14;
const HAFTA = 8;
const AY = 12;

/** Haftanın pazartesi günü. */
function hafta(gun: string): string {
  const t = new Date(`${gun}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

export function silinecekYedekler(adlar: readonly string[]): string[] {
  const yeniden = adlar
    .flatMap((ad) => {
      const m = AD.exec(ad);
      return m ? [{ ad, gun: `${m[1]}-${m[2]}-${m[3]}` }] : [];
    })
    .sort((a, b) => b.ad.localeCompare(a.ad));

  const gunler = new Set([...new Set(yeniden.map((y) => y.gun))].slice(0, GUN));
  const donemKopyalari = (donem: (gun: string) => string, adet: number) => {
    const enYeni = new Map<string, string>();
    for (const y of yeniden) if (!enYeni.has(donem(y.gun))) enYeni.set(donem(y.gun), y.ad);
    return [...enYeni.values()].slice(0, adet);
  };
  const kopyalar = new Set([...donemKopyalari(hafta, HAFTA), ...donemKopyalari((gun) => gun.slice(0, 7), AY)]);

  return yeniden.filter((y) => !gunler.has(y.gun) && !kopyalar.has(y.ad)).map((y) => y.ad);
}
