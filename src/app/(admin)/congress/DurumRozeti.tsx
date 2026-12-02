import { StatusChip, type Ton } from "@/components/ui";
import { DURUM_METNI, type KongreDurumu } from "@/lib/kongre/kural";

const TON: Record<KongreDurumu, Ton> = { yaklasan: "uyari", devam: "olumlu", tamamlandi: "notr" };

/** Kongrenin türetilmiş durumu (K-6-10) — liste satırında ve detay başlığında aynı rozet. */
export function DurumRozeti({ durum }: { durum: KongreDurumu }) {
  return <StatusChip ton={TON[durum]}>{DURUM_METNI[durum]}</StatusChip>;
}
