import type Decimal from "decimal.js";
import type { AccountClass } from "@/generated/prisma/enums";
import type { BakiyeYonu } from "@/lib/doctor-cari";
import { BRUT, tabanli } from "@/lib/taban";
import { Tutar } from "@/components/Tutar";

const BAKIYE_ETIKETI: Record<AccountClass, Record<BakiyeYonu, string>> = {
  DOKTOR: { BORC: "Doktor borçlu", ALACAK: "Doktor alacaklı (avans)", KAPALI: "Bakiye kapalı" },
  BAYI: { BORC: "Bayi borçlu", ALACAK: "Bayi alacaklı", KAPALI: "Bakiye kapalı" },
};

/** Bakiyenin yön metni carinin sınıfından (KARARLAR §5.25 (f), X-8-13). */
export function bakiyeEtiketi(yon: BakiyeYonu, sinif: AccountClass): string {
  return BAKIYE_ETIKETI[sinif][yon];
}

/** Bakiye kolonunun başlığı; hücre tabanı başlıktadır (Ü-3-1). */
export const BAKIYE_BASLIGI = tabanli("Bakiye", BRUT);

/**
 * Tablo hücresinde bakiye (K-2): çıplak negatif gösterilmez — tutar mutlak değer, yön etikette.
 * Taban etiketi kolon başlığındadır (`BAKIYE_BASLIGI`).
 */
export function BakiyeHucresi({ bakiye, yon, sinif }: { bakiye: Decimal; yon: BakiyeYonu; sinif: AccountClass }) {
  return (
    <>
      <Tutar deger={bakiye.abs()} taban={BRUT} baslikta />
      <span className="block text-xs text-slate-500">{bakiyeEtiketi(yon, sinif)}</span>
    </>
  );
}
