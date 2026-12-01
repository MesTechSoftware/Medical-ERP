import type { AccountClass } from "@/generated/prisma/enums";
import { ilk, secenek, type Parametreler } from "@/lib/liste/parametreler";

/**
 * Hesap sınıfı süzgeci — Cariler, Siparişler, Tahsilatlar ve Raporlar'ın tek tanımı (KARARLAR X-8 §(5), §5.24 (a)).
 * Adres parametresi `?sinif=DOKTOR|BAYI`; geçersiz değer yok sayılır. Saf modül.
 */
export type HesapSinifi = AccountClass;

export const SINIF_SECENEKLERI: readonly { deger: HesapSinifi; metin: string }[] = [
  { deger: "DOKTOR", metin: "Doktor" },
  { deger: "BAYI", metin: "Bayi" },
];

const SINIFLAR: readonly HesapSinifi[] = SINIF_SECENEKLERI.map((s) => s.deger);

export function sinifCoz(p: Parametreler): HesapSinifi | null {
  return secenek(ilk(p, "sinif"), SINIFLAR);
}

/** Etkin süzgeç çipinin metni: "Sınıf: Doktor" / "Sınıf: Bayi". */
export function sinifEtiketi(s: HesapSinifi): string {
  return `Sınıf: ${SINIF_SECENEKLERI.find((x) => x.deger === s)!.metin}`;
}
