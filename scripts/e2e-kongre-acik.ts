/**
 * Kongre modülü açıkken uçtan uca testler. Ürün kodu ortam değişkeni okumadığı için (§1.3 §(5))
 * bayrak `policy.ts`'te geçici olarak `true` yapılır ve koşu bitince dosya geri yazılır.
 * Süreç zorla öldürülürse dosya `true` kalabilir: `git status` ve `policy.test.ts` bunu gösterir.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const DOSYA = "src/lib/policy.ts";

// Kaydedilmemiş değişiklik varsa başlama: geri yazma o işi bozmasın.
try {
  execFileSync("git", ["diff", "--quiet", "HEAD", "--", DOSYA]);
} catch {
  console.error(`${DOSYA} dosyasında kaydedilmemiş değişiklik var; koşu başlatılmadı.`);
  process.exit(1);
}

const asil = readFileSync(DOSYA, "utf8");
if (!asil.includes("congress: false,")) {
  console.error(`${DOSYA} içinde "congress: false," bulunamadı; koşu başlatılmadı.`);
  process.exit(1);
}

// Ctrl+C çocuğu durdurur; bu süreç yaşayıp dosyayı geri yazar.
process.on("SIGINT", () => {});

let kod = 1;
try {
  writeFileSync(DOSYA, asil.replace("congress: false,", "congress: true,"));
  const sonuc = spawnSync(`npx playwright test --config playwright.kongre.config.ts ${process.argv.slice(2).join(" ")}`, {
    stdio: "inherit",
    shell: true,
  });
  kod = sonuc.status ?? 1;
} finally {
  writeFileSync(DOSYA, asil);
}
process.exit(kod);
