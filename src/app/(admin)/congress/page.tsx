import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader, Card, LinkButton, StatusChip } from "@/components/ui";
import { Ikon } from "@/components/Ikon";
import { Tutar } from "@/components/Tutar";
import { BosDurum } from "@/components/liste/BosDurum";
import { EtkinSuzgecler } from "@/components/liste/EtkinSuzgecler";
import { HizliSekmeler } from "@/components/liste/HizliSekmeler";
import { ListeSayfalama } from "@/components/liste/ListeSayfalama";
import { SuzgecAlani } from "@/components/liste/SuzgecAlani";
import { SuzgecFormu } from "@/components/liste/SuzgecFormu";
import { BAGLANTI, KONTROL_TEK_SATIR, buton } from "@/components/stil";
import { formatGun, formatSayi } from "@/lib/format";
import { kongreOturumu } from "@/lib/kongre/erisim";
import { BILDIRIM_METNI, buYil, YILLIK_SINIR, YURTDISI_SINIR } from "@/lib/kongre/kural";
import { doktorBazliSayilar, etkinlikListesi } from "@/lib/kongre/sorgu";
import { BOS_SUZGEC, bosDurum, etkinSuzgecler, kongreAdresi, suzgecCoz, type Parametreler } from "@/lib/kongre/suzgec";
import { sayfaCoz, sayfaDisi } from "@/lib/liste/sayfa";
import { BRUT, tabanli } from "@/lib/taban";

export const metadata: Metadata = { title: "Bilimsel Toplantılar" };

/**
 * Bilimsel toplantılar (KARARLAR §5.24; K-6 uyum kütüğü, ilk sürüm). İki görünüm: etkinlikler ve doktor bazlı destek
 * sayıları. Ciro, alım ve bakiye bu ekranda yoktur; doktor bazlı görünümde tutar yoktur (§5.24 (l), (n)). Bildirim
 * rozeti yalnız bilgidir (K-6 §(7)).
 */
export default async function KongrePage({ searchParams }: { searchParams: Promise<Parametreler> }) {
  await kongreOturumu();
  const params = await searchParams;
  const { suzgec } = suzgecCoz(params);
  const sayfa = sayfaCoz(params);
  const { perPage, skip, take, yer } = sayfa;
  const doktorGorunumu = suzgec.gorunum === "doktor";
  const yil = suzgec.yil ?? buYil();

  const doktorlar = doktorGorunumu ? await doktorBazliSayilar(yil, { skip, take }) : null;
  const etkinlikler = doktorGorunumu ? null : await etkinlikListesi(suzgec, { skip, take });
  const liste = doktorlar ?? etkinlikler!;
  const son = sayfaDisi(liste, perPage);
  if (son !== null) redirect(kongreAdresi(suzgec, { ...yer, page: son }));

  const sekmeler = [
    { etiket: "Etkinlikler", adres: kongreAdresi(BOS_SUZGEC), etkin: !doktorGorunumu },
    { etiket: "Doktor bazlı", adres: kongreAdresi({ ...BOS_SUZGEC, gorunum: "doktor" }), etkin: doktorGorunumu },
  ];
  const etiketler = etkinSuzgecler(suzgec);

  return (
    <div>
      <PageHeader
        title="Bilimsel Toplantılar"
        description="Kongre ve sempozyum destek kaydı"
        action={<LinkButton href="/congress/new" ikon="yeni">Yeni Etkinlik</LinkButton>}
      />

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-start gap-2">
          <HizliSekmeler sekmeler={sekmeler} />
          <SuzgecFormu
            action="/congress"
            anahtar={kongreAdresi(suzgec)}
            aria-label="Toplantı süzgeci"
            className="ml-auto flex flex-wrap items-end gap-2"
          >
            {doktorGorunumu && <input type="hidden" name="gorunum" value="doktor" />}
            <SuzgecAlani id="kongre-yil" etiket="Yıl">
              <input
                id="kongre-yil"
                name="yil"
                type="number"
                min={2000}
                max={2100}
                placeholder={doktorGorunumu ? String(yil) : "Tümü"}
                defaultValue={suzgec.yil ?? (doktorGorunumu ? yil : undefined)}
                className={`w-28 ${KONTROL_TEK_SATIR}`}
              />
            </SuzgecAlani>
            {!doktorGorunumu && (
              <>
                <SuzgecAlani id="kongre-yurt" etiket="Yurt içi / dışı">
                  <select id="kongre-yurt" name="yurt" defaultValue={suzgec.yurt ?? ""} className={KONTROL_TEK_SATIR}>
                    <option value="">Tümü</option>
                    <option value="ici">Yurt içi</option>
                    <option value="disi">Yurt dışı</option>
                  </select>
                </SuzgecAlani>
                <label className="flex h-(--control-h) items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="bildirim" value="eksik" defaultChecked={suzgec.bildirim === "eksik"} />
                  Bildirimi eksik
                </label>
              </>
            )}
            <button type="submit" className={buton("ikincil")}>
              <Ikon ad="filtrele" />
              Uygula
            </button>
          </SuzgecFormu>
        </div>
        <EtkinSuzgecler etiketler={etiketler} />
      </div>

      <Card>
        {doktorlar ? (
          <DoktorTablosu satirlar={doktorlar.satirlar} yil={yil} />
        ) : (
          <EtkinlikTablosu satirlar={etkinlikler!.satirlar} temizle={bosDurum(suzgec) === "suzgecli" ? kongreAdresi(BOS_SUZGEC) : undefined} />
        )}
      </Card>
      <ListeSayfalama sayfa={sayfa} toplam={liste.toplam} adres={kongreAdresi(suzgec)} />
    </div>
  );
}

type EtkinlikSatirlari = Awaited<ReturnType<typeof etkinlikListesi>>["satirlar"];
type DoktorSatirlari = Awaited<ReturnType<typeof doktorBazliSayilar>>["satirlar"];

function EtkinlikTablosu({ satirlar, temizle }: { satirlar: EtkinlikSatirlari; temizle?: string }) {
  return (
    <div className="tablo-kutusu">
      <table className="veri-tablosu" aria-label="Bilimsel toplantılar">
        <thead>
          <tr>
            <th>Ad</th>
            <th>Tarih</th>
            <th className="oncelik-dusuk">Yer</th>
            <th>Yurt içi / dışı</th>
            <th className="sayi">Katılımcı</th>
            <th className="sayi">{tabanli("Toplam masraf", BRUT)}</th>
            <th>Bildirim</th>
          </tr>
        </thead>
        <tbody>
          {satirlar.length === 0 && (
            <BosDurum
              colSpan={7}
              ikon={temizle ? "filtrele" : "yeni"}
              baslik={temizle ? "Bu süzgeçlere uyan toplantı yok." : "Henüz bilimsel toplantı kaydı yok."}
              temizleAdresi={temizle}
            />
          )}
          {satirlar.map((c) => (
            <tr key={c.id}>
              <td className="font-medium text-slate-900">
                <Link href={`/congress/${c.id}`} className={BAGLANTI} data-kayit={c.id}>
                  {c.name}
                </Link>
              </td>
              <td className="whitespace-nowrap">
                {formatGun(c.startDate)}
                {c.endDate.getTime() !== c.startDate.getTime() && ` – ${formatGun(c.endDate)}`}
              </td>
              <td className="oncelik-dusuk text-slate-500">{c.location}</td>
              <td>{c.isAbroad ? "Yurt dışı" : "Yurt içi"}</td>
              <td className="sayi">
                {formatSayi(c.aktifKatilimci)}
                {c.quota !== null && ` / ${formatSayi(c.quota)}`}
              </td>
              <td className="sayi">
                <Tutar deger={c.toplamMasraf} taban={BRUT} baslikta />
              </td>
              <td>{c.bildirim ? <StatusChip ton="uyari">{BILDIRIM_METNI[c.bildirim]}</StatusChip> : <span className="text-slate-400">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DoktorTablosu({ satirlar, yil }: { satirlar: DoktorSatirlari; yil: number }) {
  return (
    <div className="tablo-kutusu">
      <table className="veri-tablosu" aria-label="Doktor bazlı destek sayıları">
        <thead>
          <tr>
            <th>Doktor</th>
            <th className="oncelik-dusuk">Klinik</th>
            <th className="sayi">{yil} destek sayısı</th>
            <th className="sayi">Yurt dışı</th>
            <th>Durum</th>
          </tr>
        </thead>
        <tbody>
          {satirlar.length === 0 && <BosDurum colSpan={5} ikon="filtrele" baslik={`${yil} yılında destek kaydı yok.`} />}
          {satirlar.map((d) => {
            const asim = d.yillik > YILLIK_SINIR || d.yurtdisi > YURTDISI_SINIR;
            return (
              <tr key={d.doctorId}>
                <td className="font-medium text-slate-900">{d.fullName}</td>
                <td className="oncelik-dusuk text-slate-500">{d.clinic ?? "—"}</td>
                <td className="sayi">{formatSayi(d.yillik)}</td>
                <td className="sayi">{formatSayi(d.yurtdisi)}</td>
                <td>{asim ? <StatusChip ton="uyari">Sınır aşıldı</StatusChip> : <span className="text-slate-400">—</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
