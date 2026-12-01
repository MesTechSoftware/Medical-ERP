"use client";

import { useRouter } from "next/navigation";
import { AramaliSecim, type SecimSecenegi } from "@/components/AramaliSecim";

/**
 * Tek adımlı katılımcı seçimi (KARARLAR §5.25 (p), K-6-11): doktor seçilince adres `?doktor=` ile güncellenir, sayfa
 * (RSC) doktor özet kutusunu ve ekleme formunu çizer. "Seç" düğmesi yoktur; aynı adres doğrudan açılınca da aynı ekran
 * gelir. Seçenekler sunucudan gelir (o kongrede kayıtlı doktor yoktur).
 */
export function KatilimciSecici({ congressId, secenekler, deger }: { congressId: string; secenekler: SecimSecenegi[]; deger: string }) {
  const router = useRouter();
  return (
    <div className="max-w-xl">
      <AramaliSecim
        id="katilimci-doktor"
        etiket="Doktor"
        secenekler={secenekler}
        deger={deger}
        onSec={(id) => router.replace(`/congress/${encodeURIComponent(congressId)}?doktor=${encodeURIComponent(id)}`, { scroll: false })}
        yerTutucu="Ad, klinik, uzmanlık ya da bölge yazın…"
      />
    </div>
  );
}
