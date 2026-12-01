import { KONTROL_TEK_SATIR } from "@/components/stil";
import { SuzgecAlani } from "@/components/liste/SuzgecAlani";
import { SINIF_SECENEKLERI, type HesapSinifi } from "@/lib/liste/sinif";

/** Filtrele panelinin hesap sınıfı alanı — dört liste ekranında aynı (KARARLAR §5.24 (a)). */
export function SinifSecici({ id, deger }: { id: string; deger: HesapSinifi | null }) {
  return (
    <SuzgecAlani id={id} etiket="Hesap sınıfı">
      <select id={id} name="sinif" defaultValue={deger ?? ""} className={KONTROL_TEK_SATIR}>
        <option value="">Tümü</option>
        {SINIF_SECENEKLERI.map((s) => (
          <option key={s.deger} value={s.deger}>
            {s.metin}
          </option>
        ))}
      </select>
    </SuzgecAlani>
  );
}
