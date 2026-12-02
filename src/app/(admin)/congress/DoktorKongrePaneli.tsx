import Link from "next/link";
import { Panel, PanelBolumu as Bolum, PanelSatiri as Satir, Yok } from "@/components/panel/Panel";
import { Tutar } from "@/components/Tutar";
import { StatusChip } from "@/components/ui";
import { BAGLANTI } from "@/components/stil";
import { formatGun, formatSayi } from "@/lib/format";
import type { doktorKongrePaneli } from "@/lib/kongre/sorgu";
import { BRUT } from "@/lib/taban";

/**
 * Doktor bazlı görünümün yan paneli (K-6-12): doktorun seçili yıldaki katılımları — kongre, tarih, yurt içi/dışı,
 * gerekçe, masraf, durum. Toplam yalnız aktif katılımlardır ve satırdaki toplama eşittir; ciro ve bakiye yoktur.
 */
export function DoktorKongrePaneli({
  veri,
  yil,
  kapatAdresi,
}: {
  veri: NonNullable<Awaited<ReturnType<typeof doktorKongrePaneli>>>;
  yil: number;
  kapatAdresi: string;
}) {
  return (
    <Panel kapatAdresi={kapatAdresi} kayitId={veri.doktor.id} baslik={veri.doktor.fullName} ozet={veri.doktor.clinic ?? undefined}>
      <Bolum baslik={`${yil} özeti`}>
        <dl className="divide-y divide-slate-100">
          <Satir ad="Katılım">{formatSayi(veri.aktif)}</Satir>
          <Satir ad="Toplam kongre masrafı">
            <Tutar deger={veri.toplamMasraf} taban={BRUT} />
          </Satir>
        </dl>
      </Bolum>
      <Bolum baslik="Katılımlar">
        {veri.katilimlar.length === 0 ? (
          <Yok />
        ) : (
          <ul className="divide-y divide-slate-100">
            {veri.katilimlar.map((k) => (
              <li key={k.id} data-katilim={k.id} className="space-y-0.5 py-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/congress/${k.congressId}`} className={BAGLANTI}>
                    {k.kongre}
                  </Link>
                  {k.iptal ? <StatusChip ton="hata">İptal</StatusChip> : <StatusChip ton="olumlu">Aktif</StatusChip>}
                </div>
                <p className="text-slate-500">
                  {formatGun(k.startDate)}
                  {k.endDate.getTime() !== k.startDate.getTime() && ` – ${formatGun(k.endDate)}`} · {k.isAbroad ? "Yurt dışı" : "Yurt içi"}
                </p>
                <p className="text-slate-700">{k.reason}</p>
                <p className="tabular-nums">
                  <Tutar deger={k.masraf} taban={BRUT} />
                </p>
              </li>
            ))}
          </ul>
        )}
      </Bolum>
    </Panel>
  );
}
