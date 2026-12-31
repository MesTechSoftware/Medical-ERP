/** Canlı güncelleme: `npm run guncelle` — yedek al ve doğrula, sonra bekleyen migration'ları uygula (RUNBOOK §2.4). */
import { execSync } from "node:child_process";

import { guncelle } from "../src/lib/guncelle";

try {
  guncelle((komut) => {
    console.log(`→ ${komut}`);
    execSync(komut, { stdio: "inherit" });
  });
  console.log("✓ Güncelleme tamamlandı.");
} catch (err) {
  console.error("✗ Güncelleme durdu:", err instanceof Error ? err.message : err);
  process.exit(1);
}
