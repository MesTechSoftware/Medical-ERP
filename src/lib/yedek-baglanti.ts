/**
 * Yedek betiğinin PostgreSQL bağlantısı (`scripts/backup.ts`). Bağlantı `PG*` ortam değişkenleriyle
 * verilir: parola komut satırı argümanında görünmez. Konteyner modunda araç veritabanıyla aynı
 * konteynerin içinde koşar; adres yerelse host'a yayımlanan port (ör. 5433) orada yoktur, iç port kullanılır.
 */
export function pgOrtami(adres: string, konteynerde: boolean): Record<string, string> {
  const u = new URL(adres);
  if (!u.protocol.startsWith("postgres")) throw new Error("Yalnızca PostgreSQL destekleniyor.");
  const yerel = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  const icPort = konteynerde && yerel;
  // Adresteki TLS ayarları da taşınır; taşınmazsa libpq sertifikayı doğrulamaz, düz bağlantıya düşebilir.
  const tls: Record<string, string> = {};
  for (const ad of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    const deger = u.searchParams.get(ad);
    if (deger) tls[`PG${ad.toUpperCase()}`] = deger;
  }
  return {
    ...tls,
    PGHOST: icPort ? "localhost" : u.hostname,
    PGPORT: icPort ? "5432" : u.port || "5432",
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
  };
}
