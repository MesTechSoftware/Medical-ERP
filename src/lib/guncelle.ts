/**
 * Canlı veritabanı güncelleme sırası (KARARLAR §1.6(4)): önce doğrulanmış yedek, sonra migration. `calistir` başarısız
 * komutta hata atar; yedek alınamazsa migration'a hiç geçilmez.
 */
export function guncelle(calistir: (komut: string) => void): void {
  calistir("npm run backup");
  calistir("npx prisma migrate deploy");
}
