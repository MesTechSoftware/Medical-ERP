import Link from "next/link";
import DonemSecici from "@/components/DonemSecici";
import { Ikon } from "@/components/Ikon";
import { BosDurum } from "@/components/liste/BosDurum";
import { SuzgecFormu } from "@/components/liste/SuzgecFormu";
import { KONTROL_TEK_SATIR, buton } from "@/components/stil";
import { Card, PageHeader } from "@/components/ui";
import { donemCoz } from "@/lib/donem";
import { ilk, type Parametreler } from "@/lib/liste/parametreler";
import { numuneRaporu, numuneRaporuSecenekleri, type NumuneSuzgeci } from "@/lib/numune-raporu";
import type { Role } from "@/generated/prisma/enums";

/** Numune raporu bölümü (A-2-4): Raporlar ve Raporum'un altındaki ayrı sayfa; adet raporu, dışa aktarımı yok. */
export async function NumuneRaporu({
  kullanici,
  params,
  yol,
  geri,
}: {
  kullanici: { id: string; role: Role };
  params: Parametreler;
  yol: string;
  geri: { adres: string; etiket: string };
}) {
  const donem = donemCoz(ilk(params, "donem") ?? undefined);
  const suzgec: NumuneSuzgeci = { doktorId: ilk(params, "doktor"), urunId: ilk(params, "urun"), saticiId: ilk(params, "satici") };
  const [satirlar, secenekler] = await Promise.all([
    numuneRaporu(kullanici, donem.aralik, suzgec),
    numuneRaporuSecenekleri(kullanici),
  ]);
  const korunan: Record<string, string> = {};
  if (suzgec.doktorId) korunan.doktor = suzgec.doktorId;
  if (suzgec.urunId) korunan.urun = suzgec.urunId;
  if (suzgec.saticiId && kullanici.role === "YONETICI") korunan.satici = suzgec.saticiId;
  const saticiSutunu = kullanici.role === "YONETICI";
  const toplam = satirlar.reduce((t, s) => ({ sevk: t.sevk + s.sevk, iade: t.iade + s.iade, net: t.net + s.net }), { sevk: 0, iade: 0, net: 0 });
  const eksiVar = satirlar.some((s) => s.net < 0);

  const alanlar = [
    { ad: "doktor", etiket: "Doktor", deger: suzgec.doktorId, secenekler: secenekler.doktorlar },
    { ad: "urun", etiket: "Ürün", deger: suzgec.urunId, secenekler: secenekler.urunler },
    ...(saticiSutunu ? [{ ad: "satici", etiket: "Satıcı", deger: suzgec.saticiId, secenekler: secenekler.saticilar }] : []),
  ];

  return (
    <div>
      <PageHeader title="Numune Raporu" description="Dönemde sevk edilen ve iade edilen numune adedi" />
      <p className="mb-4 text-sm">
        <Link href={geri.adres} className={buton("ikincil")}>
          <Ikon ad="geri" />
          {geri.etiket}
        </Link>
      </p>
      <DonemSecici
        anahtar={donem.anahtar}
        yol={yol}
        korunan={korunan}
        aciklama="Sevk sevk tarihine, iade iade tarihine göre döneme girer."
      />
      <SuzgecFormu action={yol} anahtar={JSON.stringify(suzgec)} className="mb-4 flex flex-wrap items-end gap-2">
        <input type="hidden" name="donem" value={donem.anahtar} />
        {alanlar.map((a) => (
          <div key={a.ad}>
            <label htmlFor={`numune-${a.ad}`} className="mb-1 block text-xs text-slate-500">
              {a.etiket}
            </label>
            <select id={`numune-${a.ad}`} name={a.ad} defaultValue={a.deger ?? ""} className={KONTROL_TEK_SATIR}>
              <option value="">Tümü</option>
              {a.secenekler.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.ad}
                </option>
              ))}
            </select>
          </div>
        ))}
        <button type="submit" className={buton("ikincil")}>
          <Ikon ad="filtrele" />
          Süz
        </button>
      </SuzgecFormu>
      <Card>
        {eksiVar && (
          <p className="mb-3 text-xs text-slate-500" role="note">
            Eksi satır: bu dönemde iade edilen numune, sevk edilenden fazla (iade önceki dönemin sevkine ait olabilir).
          </p>
        )}
        <div className="tablo-kutusu">
          <table className="veri-tablosu" aria-label="Numune raporu">
            <thead>
              <tr>
                <th>Doktor</th>
                <th>Ürün</th>
                {saticiSutunu && <th className="oncelik-dusuk">Satıcı</th>}
                <th className="sayi">Sevk</th>
                <th className="sayi">İade</th>
                <th className="sayi">Net</th>
              </tr>
            </thead>
            <tbody>
              {satirlar.length === 0 && <BosDurum colSpan={saticiSutunu ? 6 : 5} ikon="yeni" baslik="Bu dönemde numune yok." />}
              {satirlar.map((s) => (
                <tr key={s.anahtar}>
                  <td className="font-medium text-slate-900">{s.doktorAdi}</td>
                  <td className="text-slate-700">{s.urunAdi}</td>
                  {saticiSutunu && <td className="text-slate-500 oncelik-dusuk">{s.saticiAdi ?? "—"}</td>}
                  <td className="sayi">{s.sevk}</td>
                  <td className="sayi">{s.iade}</td>
                  <td className="sayi font-medium">{s.net}</td>
                </tr>
              ))}
              {satirlar.length > 0 && (
                <tr className="font-semibold text-slate-900">
                  <td colSpan={saticiSutunu ? 3 : 2}>Toplam</td>
                  <td className="sayi">{toplam.sevk}</td>
                  <td className="sayi">{toplam.iade}</td>
                  <td className="sayi">{toplam.net}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
