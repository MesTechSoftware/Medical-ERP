import { Card } from "@/components/ui";
import { buton } from "@/components/stil";
import { BOYUT_SINIFI, type GrafikBoyutu } from "@/components/grafik/ortak";
import { kartSinifi, kpiYerlesimi } from "@/components/kpi/KpiSatiri";
import { DEGER_BOYU, DEGER_SATIRI, type KpiVaryanti } from "@/components/kpi/KpiCard";
import { ALAN, YERLESIM } from "@/components/dashboard/yerlesim";
import { panelSatiriSinifi, type EtiketGenisligi } from "@/components/panel/Panel";

/*
 * Yükleme iskeletleri (ADR-009). Ölçü tahmin edilmez: gerçek bileşenlerin sınıfları ve token'ları
 * kullanılır (PageHeader ölçüsü, Card > .tablo-kutusu > .veri-tablosu, --row-h), böylece içerik
 * gelince yerleşim kaymaz. Ton en açık gri; nabız yavaş (1,6 sn) ve hafif; azaltılmış harekette durur.
 */

function Cubuk({ className }: { className: string }) {
  return <span aria-hidden="true" className={`block animate-skeleton rounded bg-slate-100 ${className}`} />;
}

/**
 * PageHeader ile aynı ölçü: mb-6, başlık satırı telefonda kontrol yüksekliği, md ve üstünde 28 px
 * (text-xl); açıklama mt-1 + 20 px (text-sm).
 */
export function SayfaBasligiIskeleti() {
  return (
    <div className="mb-6">
      <div className="flex h-(--control-h) items-center md:h-7">
        <Cubuk className="h-5 w-48" />
      </div>
      <div className="mt-1 flex h-5 items-center">
        <Cubuk className="h-3.5 w-72 max-w-full" />
      </div>
    </div>
  );
}

/** Tablo kartı: başlık ve satır yüksekliği gerçek tablodaki gibi --row-h'den; telefonda gizlenen sütun aynı sınıfla. */
export function TabloIskeleti({ sutun = 5, satir = 8 }: { sutun?: number; satir?: number }) {
  const sutunlar = Array.from({ length: sutun }, (_, i) => i);
  const sinif = (i: number) => (i >= 3 ? "oncelik-dusuk" : undefined);
  return (
    <Card>
      <div className="tablo-kutusu">
        <table className="veri-tablosu">
          <thead>
            <tr>
              {sutunlar.map((i) => (
                <th key={i} className={sinif(i)}>
                  <Cubuk className="h-3 w-16" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: satir }, (_, r) => (
              <tr key={r}>
                {sutunlar.map((i) => (
                  <td key={i} className={sinif(i)}>
                    <Cubuk className="h-3.5 w-24" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** Başlıklı tanım listesi kartı (Hesabım profili gibi): satırlar `PanelSatiri` ile aynı ızgara ve yükseklikte. */
export function TanimListesiIskeleti({ satir = 5, etiket = "orta" }: { satir?: number; etiket?: EtiketGenisligi }) {
  return (
    <Card>
      <div className="mb-2 flex h-5 items-center">
        <Cubuk className="h-3.5 w-16" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: satir }, (_, i) => (
          <div key={i} className={panelSatiriSinifi(etiket)}>
            <span className="flex h-5 items-center">
              <Cubuk className="h-3 w-20" />
            </span>
            <span className="flex h-5 items-center">
              <Cubuk className="h-3.5 w-40 max-w-full" />
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Liste sayfası iskeleti: bölgesel (kabuk yerinde kalır), tek konteyner, tek "Yükleniyor" duyurusu. */
export function SayfaIskeleti() {
  return (
    <div role="status">
      <span className="sr-only">Yükleniyor…</span>
      <SayfaBasligiIskeleti />
      <TabloIskeleti />
    </div>
  );
}

/** Mikro grafik iskeleti: grafikle aynı ölçü (`BOYUT_SINIFI`). */
export function GrafikIskeleti({ boyut }: { boyut: GrafikBoyutu }) {
  return <span aria-hidden="true" className={`block animate-skeleton rounded bg-slate-100 ${BOYUT_SINIFI[boyut]}`} />;
}

/** KPI kartının iskelette taşıdığı yapı — gerçek kartla aynı satırlar ve aynı metinler. */
export type KpiIskeletYapisi = {
  etiket: string;
  varyant: KpiVaryanti;
  /** Para KPI'sı: değerin altında taban satırı var. */
  para: boolean;
  /** Değişim satırı ("▲ %12,4") ya da anlık not (karttaki metin). */
  degisim: boolean | { anlik: string };
  trend: boolean;
  /**
   * İkincil metrik satırı: karttakiyle aynı uzunlukta temsilî metin ("…: 0,0 gün"); dizi verilirse her öğe kendi
   * satırıdır (kartta da satır satır yazılan metrik — Raporlar ciro kırılımı).
   */
  ikincilMetrik?: string | readonly string[];
  /** Alt satır: `kpiAltNotu()` ile kurulur, karttaki metnin aynısıdır. */
  altNot?: string;
};

/**
 * Metnin kendisi kadar yer kaplayan çubuk: satır kırılımı ve yüksekliği gerçek metinle aynı. Metin
 * DOM'a değil CSS içeriğine yazılır — akış sırasında gerçek sayfayla yan yana dururken metin
 * seçicilerine (getByText) ve kopyalamaya karışmaz.
 */
function MetinCubugu({ children }: { children: string }) {
  return (
    <span
      data-metin={children}
      className="animate-skeleton rounded bg-slate-100 text-transparent box-decoration-clone before:content-[attr(data-metin)]"
    />
  );
}

/** Satır içi çubuk: içinde bulunduğu satırın yüksekliğini değiştirmez (satır kutusu yazı boyundan). */
function SatirCubugu({ className }: { className: string }) {
  return <span className={`inline-block animate-skeleton rounded bg-slate-100 ${className}`} />;
}

/**
 * KPI satırı iskeleti: `KpiSatiri` ile aynı grid (aynı container eşikleri), her kart `KpiCard` ile
 * aynı satırlar ve sınıflar. Uzunluğu değişebilen metinler (etiket, anlık not, alt not) aynı metinle
 * saydam yazılır, kırılımı gerçekle aynıdır; değer tek satırdır ve taban etiketi kendi satırındadır.
 * Kartlar veriye bakmadan birebir eşleşir (e2e kart kart ölçer).
 */
export function KpiSatiriIskeleti({ kartlar }: { kartlar: readonly KpiIskeletYapisi[] }) {
  const yer = kpiYerlesimi(kartlar.length);
  return (
    <div aria-hidden="true" className="@container mb-6">
      <div data-kpi-satiri={kartlar.length} className={`grid gap-4 ${yer.kap}`}>
        {kartlar.map((k, i) => (
          <div key={i} className={`min-w-0 ${kartSinifi(yer, i)}`}>
            <div className="@container flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium uppercase">
                <MetinCubugu>{k.etiket}</MetinCubugu>
              </div>
              <div className={`${DEGER_SATIRI} ${DEGER_BOYU[k.varyant]}`}>
                <SatirCubugu className="h-[0.8em] w-[5.5em] max-w-full" />
                {k.para && (
                  <span className="block text-xs">
                    <SatirCubugu className="h-2.5 w-14" />
                  </span>
                )}
              </div>
              {k.degisim && (
                <p className="mt-1 text-xs">
                  <MetinCubugu>{typeof k.degisim === "object" ? k.degisim.anlik : "▲ %00,0"}</MetinCubugu>
                </p>
              )}
              {k.ikincilMetrik && (
                <p className="mt-1 text-xs">
                  {typeof k.ikincilMetrik === "string" ? (
                    <MetinCubugu>{k.ikincilMetrik}</MetinCubugu>
                  ) : (
                    k.ikincilMetrik.map((m) => (
                      <span key={m} className="block">
                        <MetinCubugu>{m}</MetinCubugu>
                      </span>
                    ))
                  )}
                </p>
              )}
              {k.trend && (
                <div className="mt-3">
                  <GrafikIskeleti boyut="S" />
                </div>
              )}
              {k.altNot && (
                <p className="mt-auto pt-2 text-xs">
                  <MetinCubugu>{k.altNot}</MetinCubugu>
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Liste süzgeç çubuğu iskeleti: hızlı sekmeler ve sağdaki menü düğmeleri gerçekle aynı sınıf ve aynı
 * metinle (saydam) çizilir — dar ekranda kırılım gerçekle aynıdır. Etkin süzgeç etiketi yoktur
 * (varsayılan adres).
 */
/** `arama`: süzgeç çubuğunda arama kutusu + "Ara" düğmesi varsa (Ürünler) onun yerini tutar. */
export function SuzgecCubuguIskeleti({
  sekmeler,
  dugmeler,
  arama = false,
}: {
  sekmeler: readonly string[];
  dugmeler: readonly string[];
  arama?: boolean;
}) {
  return (
    <div aria-hidden="true" className="mb-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex flex-wrap gap-2">
          {sekmeler.map((s) => (
            <span
              key={s}
              data-metin={s}
              className="inline-flex h-(--toolbar-h) animate-skeleton items-center rounded-full bg-slate-100 px-3 text-sm font-medium text-transparent before:content-[attr(data-metin)]"
            />
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-start gap-2">
          {arama && (
            <div className="flex gap-2">
              <span className="block h-(--control-h) w-56 animate-skeleton rounded-lg bg-slate-100" />
              <span className={`${buton("ikincil")} animate-skeleton border-transparent bg-slate-100 text-transparent`}>
                <span className="size-[1.15em] shrink-0" />
                <span data-metin="Ara" className="before:content-[attr(data-metin)]" />
              </span>
            </div>
          )}
          {dugmeler.map((d) => (
            <span key={d} className={`${buton("ikincil")} animate-skeleton border-transparent bg-slate-100 text-transparent`}>
              <span className="size-[1.15em] shrink-0" />
              <span data-metin={d} className="before:content-[attr(data-metin)]" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Dönem seçici iskeleti: `DonemSecici` ile aynı satırlar (etiket + kontrol yüksekliği, açıklama metni). */
export function DonemSeciciIskeleti({ aciklama }: { aciklama: string }) {
  return (
    <div aria-hidden="true" className="mb-6 flex flex-wrap items-end gap-2">
      <div>
        <div className="mb-1 text-xs">
          <MetinCubugu>Dönem (ay)</MetinCubugu>
        </div>
        <span className="block h-(--control-h) w-40 animate-skeleton rounded-lg bg-slate-100" />
      </div>
      <span className="block h-(--control-h) w-20 animate-skeleton rounded-lg bg-slate-100" />
      <span className="block h-(--control-h) w-28 animate-skeleton rounded-lg bg-slate-100" />
      <p className="w-full text-xs">
        <MetinCubugu>{aciklama}</MetinCubugu>
      </p>
    </div>
  );
}

/** Telefonda KPI'ların üstündeki zaman filtresinin yeri (md ve üstünde filtre başlıktadır). */
export function ZamanFiltresiIskeleti() {
  return <span aria-hidden="true" className="mb-4 block h-[calc(var(--toolbar-h)+0.25rem)] animate-skeleton rounded-lg bg-slate-100 md:hidden" />;
}

/**
 * Dashboard blokları iskeleti: sayfayla aynı alanlar (`YERLESIM`). Rol iskelet anında bilinmez;
 * yönetici yerleşimi çizilir.
 */
export function DashboardBloklariIskeleti() {
  const blok = (alan: string, satir: number) => (
    <div className={`min-w-0 ${alan}`}>
      <Card>
        <div className="mb-3 flex h-5 items-center">
          <Cubuk className="h-3.5 w-32" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: satir }, (_, i) => (
            <Cubuk key={i} className="h-4 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
  return (
    <div aria-hidden="true" className="@container">
      <div className={`grid items-start gap-6 ${YERLESIM.yonetici}`}>
        {blok(ALAN.dagilim, 3)}
        {blok(ALAN.kritik, 3)}
        {blok(ALAN.dikkat, 2)}
        {blok(ALAN.akis, 8)}
        {blok(ALAN.encok, 3)}
      </div>
    </div>
  );
}

/** Sayfa şeridi iskeleti: aynı ızgara; kutu yüksekliği gerçekle aynı (dokunmatikte 44 px). */
export function SayfaSeridiIskeleti({ adet = 8 }: { adet?: number }) {
  return (
    <div aria-hidden="true" className="mt-8">
      <div className="mb-3 flex h-5 items-center">
        <Cubuk className="h-3.5 w-20" />
      </div>
      <div className="@container">
        <div className="grid grid-cols-1 gap-2 @min-[480px]:grid-cols-2 @min-[784px]:grid-cols-3 @min-[1200px]:grid-cols-4">
          {Array.from({ length: adet }, (_, i) => (
            <span key={i} className="block h-[38px] animate-skeleton rounded-lg bg-slate-100 dokunmatik:h-11" />
          ))}
        </div>
      </div>
    </div>
  );
}
