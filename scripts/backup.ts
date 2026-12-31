/**
 * PostgreSQL veritabanı yedekleme + gömülü bütünlük doğrulaması.
 *
 * Çalıştır: `npm run backup`
 *
 * Neden `pg_dump -Fc`: custom-format arşiv sıkıştırılmıştır, seçmeli geri
 * yükleme yapılabilir ve PostgreSQL'in MVCC'si sayesinde uygulama çalışırken
 * bile TUTARLI bir snapshot alınır (kilit gerekmez).
 *
 * "Test edilmemiş yedek, yedek değildir": yedek alındıktan hemen sonra aynı
 * çalıştırma içinde `pg_restore --list` ile arşiv okunur; TOC bozuksa veya
 * beklenen tablolar yoksa non-zero exit.
 *
 * `pg_dump`/`pg_restore` PostgreSQL İSTEMCİ araçlarıdır ve betiği çalıştıran
 * makinede bulunmalıdır. Yerel geliştirmede Postgres container içinde koştuğu
 * için host'ta kurulu olmayabilir; bu durumda araçlar container üzerinden
 * çalıştırılır. Üretimde (managed Postgres) host'taki araçlar kullanılır.
 *
 * Uzak yedek (KARARLAR §1.6): `YEDEK_ACIK_ANAHTAR` (age açık anahtarı) ve `YEDEK_HEDEF` (rclone hedefi) birlikte
 * verilirse doğrulanmış yedek şifrelenir, şifresizi silinir, uzağa kopyalanır, kopya bayt bayt karşılaştırılır ve
 * ancak bundan sonra süresi dolan şifreli yedekler iki yerde de silinir. İkisi de boşsa yalnız yerel yedek alınır.
 *
 * `npm run backup -- --kuru`: yedek almaz, silmez; şu an süresi dolmuş sayılan dosyaları yazar.
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

import { pgOrtami } from "../src/lib/yedek-baglanti";
import { silinecekYedekler } from "../src/lib/yedek-saklama";

const CONTAINER = process.env.PG_CONTAINER ?? "medikal_postgres";

/** Host'ta verilen komut var mı? */
function hasOnHost(cmd: string): boolean {
  try {
    // `which` Windows'ta yoktur; aracın kendisi çağrılır.
    execFileSync(cmd, ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** Container ayakta ve içinde pg araçları var mı? */
function hasInContainer(cmd: string): boolean {
  try {
    execFileSync("docker", ["exec", CONTAINER, "which", cmd], {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

/** Dosya adı için "YYYY-MM-DD-HH-mm" damgası (yerel saat). */
function timestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(
    d.getHours()
  )}-${p(d.getMinutes())}`;
}

/** Uzak yedek ayarı; ikisi de boşsa yok, yalnız biri doluysa hata (yarım ayar sessizce yerel yedeğe düşmez). */
function uzakAyari(): { anahtar: string; hedef: string } | null {
  const anahtar = process.env.YEDEK_ACIK_ANAHTAR?.trim();
  const hedef = process.env.YEDEK_HEDEF?.trim();
  if (!anahtar && !hedef) return null;
  if (!anahtar || !hedef) throw new Error("YEDEK_ACIK_ANAHTAR ve YEDEK_HEDEF birlikte verilmelidir.");
  return { anahtar, hedef };
}

const arac = (komut: string, args: string[]) => execFileSync(komut, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

/** Süresi dolan şifreli yedekler; `kuru` ise yalnız yazılır. */
function saklamaUygula(yerler: string[], kuru: boolean) {
  for (const yer of yerler) {
    const adlar = arac("rclone", ["lsf", "--files-only", yer]).split(/\r?\n/);
    for (const ad of silinecekYedekler(adlar)) {
      if (!kuru) arac("rclone", ["deletefile", `${yer.replace(/\/$/, "")}/${ad}`]);
      console.log(`  ${kuru ? "silinecek" : "silindi"}: ${ad} (${yer})`);
    }
  }
}

function uzagaKopyala(dump: string, dizin: string, { anahtar, hedef }: { anahtar: string; hedef: string }) {
  const sifreli = `${dump}.age`;
  arac("age", ["--encrypt", "--recipient", anahtar, "--output", sifreli, dump]);
  rmSync(dump);
  const ad = basename(sifreli);
  arac("rclone", ["copyto", sifreli, `${hedef.replace(/\/$/, "")}/${ad}`]);
  // Özet desteklemeyen hedefte de kesin sonuç: kopya geri okunup karşılaştırılır; fark varsa rclone hata verir.
  arac("rclone", ["check", dizin, hedef, "--include", `/${ad}`, "--one-way", "--download"]);
  console.log(`✓ Şifreli kopya doğrulandı: ${hedef} · ${ad}`);
}

function main() {
  const uzak = uzakAyari();
  const backupsDir = resolve(process.cwd(), "backups");
  mkdirSync(backupsDir, { recursive: true });

  if (process.argv.includes("--kuru")) {
    if (!uzak) throw new Error("--kuru için YEDEK_ACIK_ANAHTAR ve YEDEK_HEDEF verilmelidir.");
    saklamaUygula([uzak.hedef, backupsDir], true);
    return;
  }

  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) throw new Error("DATABASE_URL tanımlı değil.");

  const destPath = resolve(backupsDir, `backup-${timestamp()}.dump`);

  // Araçlar host'ta yoksa container üzerinden çalıştır (yerel geliştirme).
  const useContainer = !hasOnHost("pg_dump");
  if (useContainer && !hasInContainer("pg_dump")) {
    throw new Error(
      `pg_dump ne host'ta ne de "${CONTAINER}" container'ında bulundu. ` +
        "PostgreSQL client araçlarını kurun veya PG_CONTAINER ayarlayın."
    );
  }
  console.log(
    useContainer
      ? `pg_dump host'ta yok → "${CONTAINER}" container'ı kullanılıyor.`
      : "pg_dump host'ta bulundu."
  );

  // Bağlantı `PG*` ortam değişkenleriyle verilir: parola argümanda (süreç listesinde) görünmez.
  // `docker exec -e AD` değeri çağıranın ortamından alır. Prisma'nın `schema` parametresi taşınmaz.
  const pg = pgOrtami(rawUrl, useContainer);
  const env = { ...process.env, ...pg };
  const dockerExec = ["exec", "-i", ...Object.keys(pg).flatMap((ad) => ["-e", ad]), CONTAINER];

  // 1) Tutarlı online yedek (MVCC snapshot). Container modunda arşiv stdout'a
  //    yazılır (container dosya sistemine değil) ve host'ta dosyaya kaydedilir.
  if (useContainer) {
    const archive = execFileSync("docker", [...dockerExec, "pg_dump", "--format=custom"], {
      env,
      maxBuffer: 512 * 1024 * 1024,
    });
    writeFileSync(destPath, archive);
  } else {
    execFileSync("pg_dump", ["--file", destPath, "--format=custom"], {
      env,
      stdio: ["ignore", "ignore", "inherit"],
    });
  }

  // 2) Gömülü doğrulama: arşivin içindekiler listesi okunabiliyor mu ve
  //    beklediğimiz tablo arşivde var mı? (yedeği geri OKUYARAK doğrula)
  const toc = useContainer
    ? execFileSync("docker", ["exec", "-i", CONTAINER, "pg_restore", "--list"], {
        input: readFileSync(destPath),
        encoding: "utf8",
      })
    : execFileSync("pg_restore", ["--list", destPath], { encoding: "utf8" });
  if (!/\bTABLE DATA\b.*\bUser\b/.test(toc)) {
    throw new Error(
      'Doğrulama başarısız: arşivde "User" tablo verisi bulunamadı.'
    );
  }

  const tableCount = (toc.match(/\bTABLE DATA\b/g) ?? []).length;
  console.log(`✓ Yedek alındı ve doğrulandı: ${destPath}`);
  console.log(`  pg_restore --list: ok · tablo sayısı: ${tableCount}`);

  if (uzak) {
    uzagaKopyala(destPath, backupsDir, uzak);
    saklamaUygula([uzak.hedef, backupsDir], false);
  }
}

try {
  main();
} catch (err) {
  console.error(
    "✗ Yedekleme başarısız:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
}
