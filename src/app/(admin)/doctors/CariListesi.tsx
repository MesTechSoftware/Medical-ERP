import { redirect } from "next/navigation";
import { PageHeader, Card, LinkButton } from "@/components/ui";
import { ListeSayfalama } from "@/components/liste/ListeSayfalama";
import { SutunSecici } from "@/components/liste/SutunSecici";
import { sayfaCoz, sayfaDisi } from "@/lib/liste/sayfa";
import { gizliSutunlar } from "@/lib/liste/sutun-tercihi";
import { doktorKpileri, doktorListesi, doktorPaneli, doktorSuzgecSecenekleri } from "@/lib/doktor-listesi/sorgu";
import {
  CARI_SAYFALARI,
  cariListeYolu,
  doktorAdresi,
  saticiyiDogrula,
  sayfaSuzgeci,
  sinifYonlendirmesi,
  suzgecCoz,
  type CariYolu,
  type Parametreler,
} from "@/lib/doktor-listesi/suzgec";
import type { requireStaff } from "@/lib/session";
import { simdi } from "@/lib/zaman";
import { kapsamliDoktorlariGetir } from "@/lib/doctor";
import TransferForm from "./TransferForm";
import { DoktorPaneli } from "./DoktorPaneli";
import { DoktorTablosu } from "./DoktorTablosu";
import { KpiKartlari } from "./KpiKartlari";
import { SuzgecCubugu } from "./SuzgecCubugu";

/**
 * Doktorlar (`/doctors`) ve Bayiler (`/dealers`) ekranlarının ortak gövdesi (KARARLAR §5.25 (a)–(e)): sınıfı sayfa
 * tanımı (`CARI_SAYFALARI`) belirler; liste, KPI, süzgeç ve panel aynı bileşenlerdir. Rol guard'ı sayfadadır.
 */
export async function CariListesi({ yol, session, params }: { yol: CariYolu; session: Awaited<ReturnType<typeof requireStaff>>; params: Parametreler }) {
  const tanim = CARI_SAYFALARI[yol];
  // Cariyi OPERASYON da görür (X-13 §(1)); devir ve cari açma yalnız YONETICI (X-13 §(5), D-2) — yetki action'dadır.
  const yonetici = session.user.role === "YONETICI";
  const devirYetkisi = yonetici && tanim.sahiplik;
  const sayfa = sayfaCoz(params);
  const { perPage, skip, take, yer } = sayfa;
  const cozulen = suzgecCoz(params);
  const detay = cozulen.detay;

  // Eski adres: `/doctors?sinif=BAYI` Bayiler'e gider (§5.25 (e)).
  const yonlendirme = sinifYonlendirmesi(cozulen.suzgec, yol, { per: yer.per, ...(detay ? { detay } : {}) });
  if (yonlendirme) redirect(yonlendirme);

  const an = simdi();
  // Bilinmeyen ya da pasif satıcı süzgeci yok sayılır: liste, etiket ve sayaç aynı süzgeci görür.
  const secenekler = await doktorSuzgecSecenekleri(tanim.sinif);
  const suzgec = saticiyiDogrula(sayfaSuzgeci(cozulen.suzgec, yol), secenekler.saticilar.map((s) => s.id));
  // Sütun tercihi çerezdedir; gizli sütun hiç çizilmez (spec §3.4).
  const gizli = await gizliSutunlar(yol);
  const listeAdresi = doktorAdresi(suzgec, yer, yol);
  const kapsam = { AND: [kapsamliDoktorlariGetir(session.user), { accountClass: tanim.sinif }] };

  const [liste, sayilar, panel] = await Promise.all([
    doktorListesi(suzgec, { skip, take }, kapsam, an),
    doktorKpileri(tanim.sinif),
    detay ? doktorPaneli(detay) : null,
  ]);

  // Öbür sınıfın carisinin paneli kendi ekranında açılır (§5.25 (e)).
  if (panel && panel.doktor.accountClass !== tanim.sinif) {
    const hedef = cariListeYolu(panel.doktor.accountClass);
    redirect(doktorAdresi(sayfaSuzgeci(suzgec, hedef), { per: yer.per, detay: panel.doktor.id }, hedef));
  }

  // Son sayfanın satırı silinmiş ya da elle büyük sayfa yazılmışsa son sayfaya gidilir; boş durum
  // "hiç kayıt yok" demesin.
  const son = sayfaDisi(liste, perPage);
  if (son !== null) {
    redirect(doktorAdresi(suzgec, { ...yer, page: son, ...(detay ? { detay } : {}) }, yol));
  }

  const yeniAdresi = `${yol}/new`;

  return (
    <div>
      <PageHeader
        title={tanim.baslik}
        description={tanim.aciklama}
        action={yonetici ? <LinkButton href={yeniAdresi} ikon="yeni">{tanim.yeni}</LinkButton> : undefined}
      />

      <KpiKartlari sayilar={sayilar} yol={yol} />

      {tanim.sahiplik && sayilar.sahipsiz > 0 && (
        <div className="mb-4 rounded-lg border border-critical/30 bg-critical-bg px-4 py-3 text-sm text-critical">
          <strong>{sayilar.sahipsiz}</strong> doktor sahipsiz havuzda. Bir satıcıya
          atanana kadar bu doktorlara sipariş girilemez.
        </div>
      )}

      <SuzgecCubugu suzgec={suzgec} secenekler={secenekler} yol={yol} sutunMenusu={<SutunSecici liste={yol} gizli={gizli} donus={listeAdresi} />} />

      {/*
        Toplu devir (X-17 §(4)): satırlardaki kutular bu forma `form` niteliğiyle bağlıdır. Çubuk yalnız
        seçim varken (ya da devir sonucunu gösterirken) görünür (CSS `:has`). Bayide devir yoktur (§5.25 (d)).
      */}
      <div className="[&:not(:has(input[name=doctorId]:checked))_#toplu-cubuk:not(:has([data-sonuc]))]:hidden">
        {devirYetkisi && (
          <div id="toplu-cubuk" className="mb-4">
            <Card>
              <TransferForm formId="toplu-devir" sellers={secenekler.saticilar} />
            </Card>
          </div>
        )}

        <DoktorTablosu
          satirlar={liste.satirlar}
          gizli={gizli}
          devirYetkisi={devirYetkisi}
          yeniAdresi={yonetici ? { adres: yeniAdresi, metin: tanim.yeni } : null}
          suzgec={suzgec}
          yer={yer}
          an={an}
          yol={yol}
        />
      </div>

      <ListeSayfalama sayfa={sayfa} toplam={liste.toplam} adres={doktorAdresi(suzgec, {}, yol)} />

      {/* Geçersiz ya da bulunamayan kimlikte panel açılmaz (spec §3.6). */}
      {panel && <DoktorPaneli key={panel.doktor.id} veri={panel} kapatAdresi={listeAdresi} yonetici={yonetici} />}
    </div>
  );
}
