import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader, Card, LinkButton } from "@/components/ui";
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
import { buYil, DURUM_METNI, type KongreDurumu } from "@/lib/kongre/kural";
import { DurumRozeti } from "./DurumRozeti";
import { doktorBazliOzet, doktorKongrePaneli, etkinlikListesi } from "@/lib/kongre/sorgu";
import { DoktorKongrePaneli } from "./DoktorKongrePaneli";
import { BOS_SUZGEC, bosDurum, etkinSuzgecler, kongreAdresi, suzgecCoz, type Parametreler } from "@/lib/kongre/suzgec";
import { sayfaCoz, sayfaDisi } from "@/lib/liste/sayfa";
import { BRUT, tabanli } from "@/lib/taban";

export const metadata: Metadata = { title: "Kongreler" };

/**
 * Kongreler (KARARLAR §5.24, §5.25): ekibin kongre ve katılımcı yönetimi. İki görünüm: kongreler ve doktor bazlı. Ciro,
 * alım ve bakiye bu ekranda yoktur (§5.25 (n)); bildirim ve destek sınırı yoktur (§5.25 (l)).
 */
export default async function KongrePage({ searchParams }: { searchParams: Promise<Parametreler> }) {
  await kongreOturumu();
  const params = await searchParams;
  const { suzgec, detay } = suzgecCoz(params);
  const sayfa = sayfaCoz(params);
  const { perPage, skip, take, yer } = sayfa;
  const doktorGorunumu = suzgec.gorunum === "doktor";
  const yil = suzgec.yil ?? buYil();

  const [doktorlar, panel] = doktorGorunumu
    ? await Promise.all([doktorBazliOzet(yil, { skip, take }), detay ? doktorKongrePaneli(detay, yil) : null])
    : [null, null];
  const etkinlikler = doktorGorunumu ? null : await etkinlikListesi(suzgec, { skip, take });
  const liste = doktorlar ?? etkinlikler!;
  const son = sayfaDisi(liste, perPage);
  if (son !== null) redirect(kongreAdresi(suzgec, { ...yer, page: son, ...(detay ? { detay } : {}) }));

  const sekmeler = [
    { etiket: "Kongreler", adres: kongreAdresi(BOS_SUZGEC), etkin: !doktorGorunumu },
    { etiket: "Doktor bazlı", adres: kongreAdresi({ ...BOS_SUZGEC, gorunum: "doktor" }), etkin: doktorGorunumu },
  ];
  const etiketler = etkinSuzgecler(suzgec);

  return (
    <div>
      <PageHeader
        title="Kongreler"
        description="Kongre ve katılımcı yönetimi"
        action={<LinkButton href="/congress/new" ikon="yeni">Yeni Kongre</LinkButton>}
      />

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-start gap-2">
          <HizliSekmeler sekmeler={sekmeler} />
          <SuzgecFormu
            action="/congress"
            anahtar={kongreAdresi(suzgec)}
            aria-label="Kongre süzgeci"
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
                <SuzgecAlani id="kongre-durum" etiket="Durum">
                  <select id="kongre-durum" name="durum" defaultValue={suzgec.durum ?? ""} className={KONTROL_TEK_SATIR}>
                    <option value="">Tümü</option>
                    {(Object.keys(DURUM_METNI) as KongreDurumu[]).map((d) => (
                      <option key={d} value={d}>
                        {DURUM_METNI[d]}
                      </option>
                    ))}
                  </select>
                </SuzgecAlani>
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
          <DoktorTablosu satirlar={doktorlar.satirlar} yil={yil} adres={(id) => kongreAdresi(suzgec, { ...yer, detay: id })} />
        ) : (
          <EtkinlikTablosu satirlar={etkinlikler!.satirlar} temizle={bosDurum(suzgec) === "suzgecli" ? kongreAdresi(BOS_SUZGEC) : undefined} />
        )}
      </Card>
      <ListeSayfalama sayfa={sayfa} toplam={liste.toplam} adres={kongreAdresi(suzgec)} />

      {/* Geçersiz ya da bulunamayan kimlikte panel açılmaz. */}
      {panel && <DoktorKongrePaneli key={panel.doktor.id} veri={panel} yil={yil} kapatAdresi={kongreAdresi(suzgec, yer)} />}
    </div>
  );
}

type EtkinlikSatirlari = Awaited<ReturnType<typeof etkinlikListesi>>["satirlar"];
type DoktorSatirlari = Awaited<ReturnType<typeof doktorBazliOzet>>["satirlar"];

function EtkinlikTablosu({ satirlar, temizle }: { satirlar: EtkinlikSatirlari; temizle?: string }) {
  return (
    <div className="tablo-kutusu">
      <table className="veri-tablosu" aria-label="Kongreler">
        <thead>
          <tr>
            <th>Ad</th>
            <th>Tarih</th>
            <th className="oncelik-dusuk">Yer</th>
            <th>Yurt içi / dışı</th>
            <th className="sayi">Katılımcı</th>
            <th className="sayi">{tabanli("Toplam masraf", BRUT)}</th>
            <th>Durum</th>
          </tr>
        </thead>
        <tbody>
          {satirlar.length === 0 && (
            <BosDurum
              colSpan={7}
              ikon={temizle ? "filtrele" : "yeni"}
              baslik={temizle ? "Bu süzgeçlere uyan kongre yok." : "Henüz kongre kaydı yok."}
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
              <td>
                <DurumRozeti durum={c.durum} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Doktor bazlı görünüm (K-6-12): katılım sayısı ve toplam kongre masrafı; ad yan paneli açar. Ciro ve bakiye yoktur. */
function DoktorTablosu({ satirlar, yil, adres }: { satirlar: DoktorSatirlari; yil: number; adres: (doctorId: string) => string }) {
  return (
    <div className="tablo-kutusu">
      <table className="veri-tablosu" aria-label="Doktor bazlı katılım">
        <thead>
          <tr>
            <th>Doktor</th>
            <th className="oncelik-dusuk">Klinik</th>
            <th className="sayi">{yil} katılım</th>
            <th className="sayi">{tabanli("Toplam kongre masrafı", BRUT)}</th>
          </tr>
        </thead>
        <tbody>
          {satirlar.length === 0 && <BosDurum colSpan={4} ikon="filtrele" baslik={`${yil} yılında katılım kaydı yok.`} />}
          {satirlar.map((d) => (
            <tr key={d.doctorId}>
              <td className="font-medium text-slate-900">
                <Link href={adres(d.doctorId)} scroll={false} data-kayit={d.doctorId} className={`inline-flex items-center gap-0.5 ${BAGLANTI}`}>
                  <span>{d.fullName}</span>
                  <Ikon ad="sonraki" />
                </Link>
              </td>
              <td className="oncelik-dusuk text-slate-500">{d.clinic ?? "—"}</td>
              <td className="sayi">
                {formatSayi(d.yillik)}
                <span className="block text-xs text-slate-500">yurt dışı {formatSayi(d.yurtdisi)}</span>
              </td>
              <td className="sayi">
                <Tutar deger={d.masraf} taban={BRUT} baslikta />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
