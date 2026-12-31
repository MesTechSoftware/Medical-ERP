import Link from "next/link";
import { Card, LinkButton } from "@/components/ui";
import { Ikon } from "@/components/Ikon";
import { BosDurum } from "@/components/liste/BosDurum";
import { bakiyeYonu } from "@/lib/doctor-cari";
import type { DoktorSatiri } from "@/lib/doktor-listesi/sorgu";
import { BAYI_SUTUNLARI, SUTUNLAR, type BayiSutunAnahtari, type SutunAnahtari as DoktorSutunu } from "@/lib/doktor-listesi/sutunlar";

type SutunAnahtari = DoktorSutunu | BayiSutunAnahtari;
import { bosDurum, doktorAdresi, type BosDurum as BosTur, type CariYolu, type DoktorSuzgeci } from "@/lib/doktor-listesi/suzgec";
import { formatPhone } from "@/lib/phone";
import { BAKIYE_BASLIGI, BakiyeHucresi } from "@/components/doktor/bakiye";
import { DurumRozetleri } from "@/components/doktor/DurumRozetleri";
import { SonSiparisHucresi } from "@/components/doktor/SonSiparisHucresi";
import { BAGLANTI } from "@/components/stil";

/** Sütun başlıkları; Bakiye'nin tabanı başlıktadır (`BAKIYE_BASLIGI` — Ü-3-1). */
const BASLIK: Record<SutunAnahtari, { metin: string; sinif?: string }> = {
  klinik: { metin: "Klinik / Bölge", sinif: "oncelik-dusuk" },
  bolge: { metin: "Şehir / Bölge", sinif: "oncelik-dusuk" },
  telefon: { metin: "Telefon", sinif: "oncelik-dusuk" },
  satici: { metin: "Sorumlu Satıcı" },
  fiyatListesi: { metin: "Fiyat Listesi", sinif: "oncelik-dusuk" },
  siparis: { metin: "Sipariş", sinif: "sayi oncelik-dusuk" },
  sonSiparis: { metin: "Son Sipariş", sinif: "oncelik-dusuk" },
  bakiye: { metin: BAKIYE_BASLIGI, sinif: "sayi" },
  durum: { metin: "Durum" },
};

/** Boş liste metinleri (spec Ü-18 §3.5). */
const BOS: Record<BosTur, { ikon: "yeni" | "onayla" | "filtrele"; baslik: string }> = {
  "hic-kayit": { ikon: "yeni", baslik: "Henüz cari yok." },
  sahipsiz: { ikon: "onayla", baslik: "Sahipsiz cari yok — tüm doktorlar bir satıcıya atanmış." },
  "eksik-fatura": { ikon: "onayla", baslik: "Fatura bilgisi eksik cari yok." },
  suzgecli: { ikon: "filtrele", baslik: "Bu süzgeçlere uyan cari bulunamadı." },
};

/**
 * Cari listesinin tablosu (spec Ü-18 §3.3). Eksik fatura bilgisi yalnız "Eksik fatura" rozetiyle
 * işaretlenir (A-13-3; satır arka planı yok — Paket 16). Gizli sütunun başlığı ve hücresi çizilmez. İsim yan paneli açar.
 * Sütunlar ekranın tanımındandır: Bayiler'de Ünvan, Şehir / Bölge ve Fiyat Listesi vardır, Sorumlu Satıcı yoktur (X-8-12).
 */
export function DoktorTablosu({
  satirlar,
  gizli,
  devirYetkisi,
  yeniAdresi,
  suzgec,
  yer,
  an,
  yol,
}: {
  satirlar: DoktorSatiri[];
  gizli: ReadonlySet<SutunAnahtari>;
  devirYetkisi: boolean;
  /** Boş listedeki "Yeni …" düğmesi; cari açamayan role `null`. */
  yeniAdresi: { adres: string; metin: string } | null;
  yol: CariYolu;
  suzgec: DoktorSuzgeci;
  /** Listenin sayfası; panel bağlantısı korur. */
  yer: { page?: number; per?: number };
  an: Date;
}) {
  const sutunlar: readonly { anahtar: SutunAnahtari }[] = yol === "/dealers" ? BAYI_SUTUNLARI : SUTUNLAR;
  const gorunur = sutunlar.filter((s) => !gizli.has(s.anahtar)).map((s) => s.anahtar);
  // Ekranın tanımında olmayan sütun da çizilmez (Bayiler'de klinik ve satıcı yoktur).
  const acik = (k: SutunAnahtari) => gorunur.includes(k);

  return (
    <Card>
      <div className="tablo-kutusu">
        <table className="veri-tablosu">
          <thead>
            <tr>
              <th className="w-8"></th>
              <th>{yol === "/dealers" ? "Ünvan" : "Ad Soyad"}</th>
              {gorunur.map((k) => (
                <th key={k} className={BASLIK[k].sinif}>
                  {BASLIK[k].metin}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {satirlar.length === 0 && (
              <BosHucre tur={bosDurum(suzgec)} colSpan={2 + gorunur.length} yeni={yeniAdresi} temizleAdresi={yol} />
            )}
            {satirlar.map((d) => (
              <tr key={d.id}>
                <td>
                  {devirYetkisi && d.accountClass === "DOKTOR" && (
                    <label className="dokunma-hedefi">
                      <input
                        type="checkbox"
                        id={`sec-${d.id}`}
                        name="doctorId"
                        value={d.id}
                        form="toplu-devir"
                        aria-label={`${d.fullName} seç`}
                      />
                    </label>
                  )}
                </td>
                <td className="font-medium text-slate-900">
                  {/* İsim yan paneli açar (spec §3.6); kapanınca odak `data-kayit` ile buraya döner. */}
                  <Link
                    href={doktorAdresi(suzgec, { ...yer, detay: d.id }, yol)}
                    scroll={false}
                    data-kayit={d.id}
                    className={`inline-flex items-center gap-0.5 ${BAGLANTI}`}
                  >
                    <span>
                      {d.title ? `${d.title} ` : ""}
                      {d.fullName}
                    </span>
                    <Ikon ad="sonraki" />
                  </Link>
                </td>
                {acik("klinik") && (
                  <td className="text-slate-500 oncelik-dusuk">
                    {d.clinic}
                    <span className="ml-1 text-xs text-slate-400">{d.region}</span>
                  </td>
                )}
                {acik("bolge") && (
                  <td className="text-slate-500 oncelik-dusuk">{[d.city, d.region].filter(Boolean).join(" · ") || "—"}</td>
                )}
                {acik("telefon") && (
                  <td className="tabular-nums text-slate-500 oncelik-dusuk">{formatPhone(d.phoneNormalized)}</td>
                )}
                {acik("satici") && (
                  <td>
                    {d.accountClass === "BAYI" ? (
                      <span className="text-slate-400">—</span>
                    ) : d.ownerSeller ? (
                      <span className="text-slate-900">{d.ownerSeller.name}</span>
                    ) : (
                      <span className="font-medium text-critical">Sahipsiz</span>
                    )}
                  </td>
                )}
                {acik("fiyatListesi") && (
                  <td className="text-slate-500 oncelik-dusuk">
                    {d.priceList ? `${d.priceList.code} — ${d.priceList.name}` : <span className="text-slate-400">—</span>}
                  </td>
                )}
                {acik("siparis") && <td className="sayi oncelik-dusuk">{d._count.orders}</td>}
                {acik("sonSiparis") && <SonSiparisHucresi son={d.sonSiparis} an={an} />}
                {acik("bakiye") && d.risk && (
                  <td className="sayi whitespace-nowrap">
                    <BakiyeHucresi bakiye={d.risk.bakiye} yon={bakiyeYonu(d.risk.bakiye)} sinif={d.accountClass} />
                  </td>
                )}
                {acik("durum") && (
                  <td>
                    <DurumRozetleri status={d.status} eksikFatura={d.eksikFatura} risk={d.risk} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BosHucre({
  tur,
  colSpan,
  yeni,
  temizleAdresi,
}: {
  tur: BosTur;
  colSpan: number;
  yeni: { adres: string; metin: string } | null;
  temizleAdresi: CariYolu;
}) {
  return (
    <BosDurum
      colSpan={colSpan}
      {...BOS[tur]}
      temizleAdresi={tur === "suzgecli" ? temizleAdresi : undefined}
      eylem={
        tur === "hic-kayit" && yeni ? (
          <LinkButton href={yeni.adres} ikon="yeni">
            {yeni.metin}
          </LinkButton>
        ) : undefined
      }
    />
  );
}
