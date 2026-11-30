import Link from "next/link";
import { Ikon } from "@/components/Ikon";
import { EtkinSuzgecler } from "@/components/liste/EtkinSuzgecler";
import { HizliSekmeler } from "@/components/liste/HizliSekmeler";
import { AcilirPanel } from "@/components/liste/AcilirPanel";
import { SuzgecFormu } from "@/components/liste/SuzgecFormu";
import { KONTROL_TEK_SATIR, buton } from "@/components/stil";
import { donemEtiketi, etkinSuzgecler, hizliSekmeler, siparisAdresi, type SekmeSayilari, type SiparisSuzgeci, type SiparisYolu } from "@/lib/siparis-listesi/suzgec";
import { SuzgecAlani } from "@/components/liste/SuzgecAlani";
import { SinifSecici } from "@/components/liste/SinifSecici";

/**
 * Sipariş listesinin süzgeç çubuğu (spec Ü-23 §3.3): durum sekmeleri, Filtrele paneli (GET formu; tarih,
 * hesap sınıfı, satıcı, metin — durum ve sayfa boyu gizli alanla korunur), etkin süzgeç etiketleri, sütun menüsü
 * yuvası. Sınıf ve satıcı alanı yalnız yönetici ekranında (`/orders`) çizilir; Siparişlerim (Ü-31) liste zaten kendi
 * siparişleridir. Bayiler seçiliyken satıcı alanı pasiftir: bayi siparişi satıcısızdır (KARARLAR §5.24 (b)).
 */
export function SuzgecCubugu({
  suzgec,
  per,
  saticilar,
  sutunMenusu,
  yol,
  sayilar,
}: {
  suzgec: SiparisSuzgeci;
  sayilar: SekmeSayilari;
  per: number | undefined;
  saticilar?: readonly { id: string; name: string; isActive: boolean }[];
  sutunMenusu?: React.ReactNode;
  yol: SiparisYolu;
}) {
  const etiketler = etkinSuzgecler(suzgec, (id) => saticilar?.find((s) => s.id === id)?.name, yol);
  const uygulanan = siparisAdresi(suzgec, {}, yol);
  // Durum sekmeden seçilir; Filtrele sayacı yalnız panelin alanlarını sayar.
  const paneldekiler = etiketler.filter((e) => e.anahtar !== "durum").length;
  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex min-w-0 max-w-full flex-col gap-1">
          <HizliSekmeler sekmeler={hizliSekmeler(suzgec, yol, sayilar)} kaydir />
          {/* Sekme sayılarının dönemi sekmelerin yanında görünür (A-5-8). */}
          <p data-donem className="px-1 text-xs text-slate-500">
            Dönem: {donemEtiketi(suzgec)}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-start gap-2">
          {/* Uygulanan süzgeç değişince panel kapalı, form yeni değerlerle kurulur. */}
          <AcilirPanel key={uygulanan} className="relative">
            <summary className={`${buton("ikincil")} cursor-pointer list-none`}>
              <Ikon ad="filtrele" />
              {paneldekiler > 0 ? `Filtrele · ${paneldekiler}` : "Filtrele"}
            </summary>
            <SuzgecFormu
              action={yol}
              anahtar={uygulanan}
              aria-label="Sipariş süzgeci"
              className="absolute right-0 z-20 mt-2 grid w-[min(36rem,calc(100vw-2rem))] gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg sm:grid-cols-2"
            >
              {suzgec.durum && <input type="hidden" name="durum" value={suzgec.durum} />}
              {per && <input type="hidden" name="per" value={per} />}
              <SuzgecAlani id="suzgec-baslangic" etiket="Başlangıç">
                <input type="date" id="suzgec-baslangic" name="baslangic" defaultValue={suzgec.baslangic ?? ""} className={KONTROL_TEK_SATIR} />
              </SuzgecAlani>
              <SuzgecAlani id="suzgec-bitis" etiket="Bitiş">
                <input type="date" id="suzgec-bitis" name="bitis" defaultValue={suzgec.bitis ?? ""} className={KONTROL_TEK_SATIR} />
              </SuzgecAlani>
              {yol === "/orders" && <SinifSecici id="suzgec-sinif" deger={suzgec.sinif} />}
              {yol === "/orders" && saticilar && (
                <SuzgecAlani id="suzgec-satici" etiket="Satıcı">
                  <select
                    id="suzgec-satici"
                    name="satici"
                    defaultValue={suzgec.satici ?? ""}
                    disabled={suzgec.sinif === "BAYI"}
                    title={suzgec.sinif === "BAYI" ? "Bayi siparişinin satıcısı olmaz" : undefined}
                    className={KONTROL_TEK_SATIR}
                  >
                    <option value="">Tümü</option>
                    {saticilar.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.isActive ? s.name : `${s.name} · pasif`}
                      </option>
                    ))}
                  </select>
                </SuzgecAlani>
              )}
              <SuzgecAlani id="suzgec-q" etiket="Ara">
                <input
                  type="search"
                  id="suzgec-q"
                  name="q"
                  maxLength={100}
                  placeholder="Belge no, cari ya da klinik"
                  defaultValue={suzgec.q ?? ""}
                  className={KONTROL_TEK_SATIR}
                />
              </SuzgecAlani>
              <div className="flex items-center gap-3 sm:col-span-2">
                <button type="submit" className={buton("birincil")}>
                  <Ikon ad="filtrele" />
                  Uygula
                </button>
                <Link href={yol} scroll={false} className={buton("metin")}>
                  <Ikon ad="vazgec" />
                  Temizle
                </Link>
              </div>
            </SuzgecFormu>
          </AcilirPanel>
          {sutunMenusu}
        </div>
      </div>

      <EtkinSuzgecler etiketler={etiketler} />
    </div>
  );
}
