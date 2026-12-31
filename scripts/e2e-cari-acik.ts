/**
 * Cari takibi modülü açıkken uçtan uca testler (KARARLAR §5.26). Ürün kodu ortam değişkeni okumadığı için (§1.3 §(5))
 * bayrak `policy.ts`'te geçici olarak `true` yapılır ve koşu bitince dosya geri yazılır.
 * Süreç zorla öldürülürse dosya `true` kalabilir: `git status` ve `policy.test.ts` bunu gösterir.
 *
 * Koşulan dosyalar: modüle göre davranışı değişen, yani `CARI_ACIK` kullanan spec'lerin hepsi.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const DOSYA = "src/lib/policy.ts";
const KAPALI = "receivables: false,";

// Git'e eklenmemiş değişiklik varsa başlama: geri yazma o işi bozmasın.
try {
  execFileSync("git", ["diff", "--quiet", "--", DOSYA]);
} catch {
  console.error(`${DOSYA} dosyasında git'e eklenmemiş değişiklik var; koşu başlatılmadı.`);
  process.exit(1);
}

const asil = readFileSync(DOSYA, "utf8");
if (!asil.includes(KAPALI)) {
  console.error(`${DOSYA} içinde "${KAPALI}" bulunamadı; koşu başlatılmadı.`);
  process.exit(1);
}

const dosyalar = readdirSync("e2e", { recursive: true, encoding: "utf8" })
  .map((d) => d.replaceAll("\\", "/"))
  .filter((d) => d.endsWith(".spec.ts") && readFileSync(`e2e/${d}`, "utf8").includes("CARI_ACIK"));

// Ctrl+C çocuğu durdurur; bu süreç yaşayıp dosyayı geri yazar.
process.on("SIGINT", () => {});

let kod = 1;
try {
  writeFileSync(DOSYA, asil.replace(KAPALI, "receivables: true,"));
  const sonuc = spawnSync(`npx playwright test ${[...dosyalar, ...process.argv.slice(2)].join(" ")}`, {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, PLAYWRIGHT_HTML_OUTPUT_DIR: "playwright-report-cari" },
  });
  kod = sonuc.status ?? 1;
} finally {
  writeFileSync(DOSYA, asil);
}
process.exit(kod);
