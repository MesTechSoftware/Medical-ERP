import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buton } from "@/components/stil";
import { Ikon } from "@/components/Ikon";
import { requireAdmin } from "@/lib/session";
import { BRUT, MATRAH } from "@/lib/taban";
import { donemBitisAyi, donemCoz, karsilastirmaAraliklari, karsilastirmaNotu, sonAylar } from "@/lib/donem";
import { kpiGetir } from "@/lib/kpi/getir";
import { modulAcikMi } from "@/lib/modul";
import { simdi } from "@/lib/zaman";
import DonemSecici from "@/components/DonemSecici";
import { ilk, type Parametreler } from "@/lib/liste/parametreler";
import SaticiRaporTablosu from "@/components/SaticiRaporTablosu";
import { ListeSayfalama } from "@/components/liste/ListeSayfalama";
import { SutunSecici } from "@/components/liste/SutunSecici";
import { gizliSutunlar } from "@/lib/liste/sutun-tercihi";
import { sayfaCoz, sayfaDisi } from "@/lib/liste/sayfa";
import { doktorSiralamasi, saticiSecenekleri } from "@/lib/rapor-listesi/sorgu";
import { SAHIPSIZ, SINIF_SEKMELERI, korunanlar, raporAdresi, saticiAdresi, sekmeAdresi, suzgecCoz } from "@/lib/rapor-listesi/suzgec";
import { HizliSekmeler } from "@/components/liste/HizliSekmeler";
import { DoktorSiralamasi } from "./DoktorSiralamasi";
import {
  ciroOku,
  ciroOzeti,
  ciroOzetiAraligi,
  getSellerReports,
  kapsayanAralik,
  saticiCiroSerileri,
  tahsilatToplamlari,
} from "@/lib/reports-service";
import { PageHeader, Card } from "@/components/ui";
import { KovaOzeti } from "@/components/kpi/KovaOzeti";
import { KpiCard } from "@/components/kpi/KpiCard";
import { KpiSatiri } from "@/components/kpi/KpiSatiri";
import { Tutar } from "@/components/Tutar";
import { payYuzdesi } from "@/lib/kpi/olcek";
import { formatla, type ParaDegeri } from "@/lib/money";

/**
 * FR-62/FR-63/FR-60: Raporlar. KDV toggle'ı C6'da söküldü (GÇ-9, Ü-3 §(3)):
 * ciro daima KDV hariç (matrah), tahsilat daima KDV dahil (brüt); her
 * tutarın tabanı başlığında yazılıdır (Ü-3 §(6)/(7)).
 * KPI'lar seçili döneme bağlıdır (K-4); karşılaştırma K-1, "tüm zamanlar"da yoktur (ADR-010).
 * Doktor ciro sıralaması dönemin bütün cirolu carileridir; süzgeç ve sütun seçici (spec Ü-27, X-1-2).
 * Hesap sınıfı sayfanın üstündeki sekmededir (Tümü · Doktorlar · Bayiler — KARARLAR §5.25 (h)–(j)): ciro, tahsilat ve
 * iade KPI'ları sekmenin sınıfından, ciro aynı okumadan sınıf koşuluyla; kırılım yalnız Tümü'de; Bayiler'de hakediş
 * ve satıcı performansı yoktur (bayi prime girmez).
 */
export const metadata: Metadata = { title: "Raporlar" };

/** Dönem cirosunun hesap sınıfı kırılımı (KARARLAR §5.24 (e)): "Doktor ₺…" / "Bayi ₺… · %…"; parçalar ciroyla aynı okumadan. */
function CiroKirilimi({ k, ciro }: { k: Record<"DOKTOR" | "BAYI", ParaDegeri>; ciro: ParaDegeri }) {
  const pay = payYuzdesi(k.BAYI, ciro);
  return (
    // İki satır: dar kartta (dört kart yan yana) tek satıra sığmaz; satır sayısı veriye bağlı olmasın (iskelet).
    <span data-kirilim>
      <span className="block">
        Doktor <Tutar deger={k.DOKTOR} taban={MATRAH} />
      </span>
      <span className="block">
        Bayi <Tutar deger={k.BAYI} taban={MATRAH} />
        {pay !== null && ` · ${formatla(pay, "oran")}`}
      </span>
    </span>
  );
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Parametreler>;
}) {
  const session = await requireAdmin();
  const an = simdi();
  const params = await searchParams;
  // Tekrarlanan `donem` dizi gelir; ilk değer okunur.
  const donem = donemCoz(ilk(params, "donem") ?? undefined, an);
  const k = karsilastirmaAraliklari(donem, an);
  const aylar = sonAylar(6, donemBitisAyi(donem, an), an);
  const baglam = { yol: "/reports", kullaniciId: session.user.id };
  const not = karsilastirmaNotu(k.devamEdiyor);
  const suzgec = suzgecCoz(params);
  const sayfa = sayfaCoz(params);
  const { perPage, skip, take, yer } = sayfa;
  const gizli = await gizliSutunlar("/reports");

  // Seçeneklerde olmayan satıcı (eski yer imi, elle yazılmış kimlik) ağır sorgulardan önce adresten düşer; Bayiler'le
  // gelen satıcı da (bayinin sahibi olmaz — KARARLAR §5.24 (b)): adres uygulanan süzgeci gösterir.
  const saticilar = await saticiSecenekleri();
  const bayideSatici = suzgec.sinif === "BAYI" && ilk(params, "satici") !== null;
  if (bayideSatici || (suzgec.satici && suzgec.satici !== SAHIPSIZ && !saticilar.some((u) => u.id === suzgec.satici))) {
    redirect(raporAdresi({ ...suzgec, satici: null }, yer));
  }

  // Dönemin sevk ve iade satırları bir kez okunur: KPI özeti, satıcı raporu, satıcı serileri ve doktor sıralaması
  // aynı okumadan hesaplanır (aynı satırlar dört kez okunmaz); her hesabın kendi sorguları okumayla aynı turdadır.
  const g = { kovalar: aylar, ...k };
  const sirket = { tur: "sirket" } as const;
  const sinif = suzgec.sinif ?? undefined;
  const bayiSekmesi = sinif === "BAYI";
  const okuma = ciroOku(kapsayanAralik([ciroOzetiAraligi(g), donem.aralik, ...aylar.map((a) => a.aralik)]), sirket);
  const [sellers, siralama, ozet, tahsilat] = await Promise.all([
    bayiSekmesi ? [] : getSellerReports(session.user, donem.aralik, okuma),
    doktorSiralamasi(donem.aralik, suzgec, { skip, take }, sirket, okuma),
    // Sınıf sekmesinde aynı okuma sınıf koşuluyla süzülür (§5.25 (i)).
    kpiGetir(() => ciroOzeti(g, { tur: "sirket", sinif }, okuma), baglam),
    // Cari takibi kapalıyken tahsilat okunmaz, kartı yoktur (KARARLAR §5.26).
    modulAcikMi("receivables") ? kpiGetir(() => tahsilatToplamlari(k.onceki ? [k.simdi, k.onceki] : [k.simdi], sinif), baglam) : null,
  ]);
  const seriler = bayiSekmesi ? new Map() : await saticiCiroSerileri(aylar, sellers.map((s) => s.sellerId), okuma);
  const karsilastir = <T,>(onceki: T | null | undefined) => (k.onceki ? { onceki: onceki ?? null, not } : undefined);
  // Sayfa dışı adres son sayfaya gider.
  const son = sayfaDisi(siralama, perPage);
  if (son !== null) {
    redirect(raporAdresi(suzgec, { ...yer, page: son }));
  }
  const adres = raporAdresi(suzgec, yer);

  return (
    <div>
      <PageHeader
        title="Raporlar"
        description="Ciro ve performans"
        action={
          <Link href="/reports/numune" className={buton("ikincil")}>
            <Ikon ad="detay" />
            Numune raporu
          </Link>
        }
      />

      <div className="mb-4">
        <HizliSekmeler
          sekmeler={SINIF_SEKMELERI.map((t) => ({ etiket: t.etiket, adres: sekmeAdresi(suzgec, t.sinif, yer.per), etkin: suzgec.sinif === t.sinif }))}
        />
      </div>

      {/* Dönem değişince süzgeç ve sayfa boyu korunur (Raporum gibi). */}
      <DonemSecici anahtar={donem.anahtar} yol="/reports" korunan={{ ...korunanlar(suzgec), ...(yer.per ? { per: String(yer.per) } : {}) }} />

      {/* FR-60: kanal karşılaştırması C5'te söküldü (X-8) */}
      <KpiSatiri>
        <KpiCard
          etiket="Dönem Cirosu"
          varyant="birincil"
          iyiYon="yukari-iyi"
          bosDavranisi="sifir"
          tutar={ozet.tamam ? ozet.deger.simdi.ciro : null}
          taban={MATRAH}
          ikincilMetrik={ozet.tamam && !sinif ? <CiroKirilimi k={ozet.deger.kirilim} ciro={ozet.deger.simdi.ciro} /> : undefined}
          karsilastirma={ozet.tamam ? karsilastir(ozet.deger.onceki?.ciro) : undefined}
          trend={
            ozet.tamam
              ? {
                  seri: ozet.deger.seri,
                  sonDevamEdiyor: aylar[aylar.length - 1].devamEdiyor,
                  ozet: <KovaOzeti baslik="Son 6 ay ciro" kovalar={aylar} tur="ay" seri={ozet.deger.seri} taban={MATRAH} />,
                }
              : undefined
          }
          hataReferansi={ozet.tamam ? undefined : ozet.referans}
        />
        {!bayiSekmesi && (
          <KpiCard
            etiket="Dönem Hakedişi"
            varyant="ikincil"
            iyiYon="notr"
            bosDavranisi="sifir"
            tutar={ozet.tamam ? ozet.deger.simdi.hakedis : null}
            taban={MATRAH}
            karsilastirma={ozet.tamam ? karsilastir(ozet.deger.onceki?.hakedis) : undefined}
            hataReferansi={ozet.tamam ? undefined : ozet.referans}
          />
        )}
        {tahsilat && (
          <KpiCard
            etiket="Dönem Tahsilatı"
            varyant="ikincil"
            iyiYon="yukari-iyi"
            bosDavranisi="sifir"
            tutar={tahsilat.tamam ? tahsilat.deger[0] : null}
            taban={BRUT}
            karsilastirma={tahsilat.tamam ? karsilastir(tahsilat.deger[1]) : undefined}
            hataReferansi={tahsilat.tamam ? undefined : tahsilat.referans}
          />
        )}
        <KpiCard
          etiket="Dönem İadesi"
          varyant="baglamsal"
          iyiYon="asagi-iyi"
          bosDavranisi="sifir"
          tutar={ozet.tamam ? ozet.deger.simdi.iade : null}
          taban={MATRAH}
          karsilastirma={ozet.tamam ? karsilastir(ozet.deger.onceki?.iade) : undefined}
          hataReferansi={ozet.tamam ? undefined : ozet.referans}
        />
      </KpiSatiri>

      {/* FR-62: satıcı performans karşılaştırması · X-1: dönem cirosu, hakediş, tahsilat. Bayide yoktur (§5.25 (j)). */}
      {!bayiSekmesi && (
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            Satıcı Performansı
          </h2>
          <SaticiRaporTablosu satirlar={sellers} seriler={{ aylar, degerler: seriler }} saticiBaglantisi={(id) => saticiAdresi(suzgec, id)} />
        </Card>
      )}

      {/* FR-63: doktor ciro sıralaması (Ü-27: bütün cirolu cariler, süzgeç, sayfalama) */}
      <div className={bayiSekmesi ? undefined : "mt-6"}>
        <DoktorSiralamasi
          satirlar={siralama.satirlar}
          suzgec={suzgec}
          per={yer.per}
          saticilar={saticilar}
          gizli={gizli}
          sutunMenusu={<SutunSecici liste="/reports" gizli={gizli} donus={adres} />}
        />
        <ListeSayfalama sayfa={sayfa} toplam={siralama.toplam} adres={raporAdresi(suzgec)} />
      </div>
    </div>
  );
}
