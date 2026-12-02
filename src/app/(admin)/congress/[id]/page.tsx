import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Card, StatusChip } from "@/components/ui";
import { Ikon } from "@/components/Ikon";
import { IslemFormu } from "@/components/Sonuc";
import { Tutar } from "@/components/Tutar";
import { SUZGEC_ETIKETI } from "@/components/liste/SuzgecAlani";
import { KONTROL_COK_SATIR, KONTROL_TEK_SATIR, buton } from "@/components/stil";
import { formatDateTime, formatGun, formatSayi } from "@/lib/format";
import { kongreOturumu } from "@/lib/kongre/erisim";
import { etkinlikYili, kongreDurumu } from "@/lib/kongre/kural";
import { DurumRozeti } from "../DurumRozeti";
import { etkinlikDetayi, katilimciSecenekleri, secilenDoktorBilgisi } from "@/lib/kongre/sorgu";
import { ilk, kimlik, type Parametreler } from "@/lib/liste/parametreler";
import { GEREKCE_AZAMI } from "@/lib/sonuc";
import { BRUT, tabanli } from "@/lib/taban";
import { etkinlikGuncelleAction, katilimEkleAction, katilimIptalAction } from "../actions";
import { EtkinlikFormu } from "../EtkinlikFormu";
import { KatilimciSecici } from "./KatilimciSecici";
import { KatilimEkleme } from "./KatilimEkleme";

export const metadata: Metadata = { title: "Kongre" };

const KUTU = `w-full ${KONTROL_TEK_SATIR}`;

/**
 * Kongre detayı (KARARLAR §5.24, §5.25): bilgiler (düzenlenir), katılımcı ekleme ve katılımcı tablosu. Doktor seçimi
 * tek adımdır ve adres parametresidir (`?doktor=`): seçilince kongrenin yılındaki katılım sayıları kutuda görünür.
 * Seçicide bu kongreye kayıtlı doktor yoktur; adres elle verilmişse "zaten kayıtlı" yazar (§5.25 (p), K-6-11). Seçicide
 * yalnız ad, klinik, uzmanlık ve bölge vardır — ciro/bakiye yoktur (§5.25 (n)). Bildirim ve destek sınırı yoktur.
 */
export default async function KongreDetayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Parametreler> }) {
  const session = await kongreOturumu();
  const { id } = await params;
  const p = await searchParams;
  const detay = await etkinlikDetayi(id);
  if (!detay) notFound();
  const { congress: c, katilimcilar } = detay;
  const yil = etkinlikYili(c.startDate);
  const doktorId = kimlik(ilk(p, "doktor"));
  const [secenekler, secilen] = await Promise.all([katilimciSecenekleri(c.id), doktorId ? secilenDoktorBilgisi(doktorId, yil, c.id) : null]);
  const yonetici = session.user.role === "YONETICI";
  const kontenjanDolu = c.quota !== null && detay.aktifKatilimci >= c.quota;
  // Durum saklanmaz, İstanbul gününden türetilir (K-6-10).
  const durum = kongreDurumu(c);

  return (
    <div className="space-y-4">
      <PageHeader
        title={c.name}
        rozet={<DurumRozeti durum={durum} />}
        description={`${formatGun(c.startDate)}${c.endDate.getTime() !== c.startDate.getTime() ? ` – ${formatGun(c.endDate)}` : ""} · ${c.location} · ${c.isAbroad ? "Yurt dışı" : "Yurt içi"}`}
        action={
          <Link href="/congress" className={buton("metin")}>
            <Ikon ad="geri" />
            Kongreler
          </Link>
        }
      />

      <Card>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Uzmanlık alanı</dt>
            <dd>{c.specialty ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Katılımcı</dt>
            <dd>
              {formatSayi(detay.aktifKatilimci)}
              {c.quota !== null ? ` / ${formatSayi(c.quota)} kontenjan` : " (kontenjan yok)"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Toplam masraf</dt>
            <dd>
              <Tutar deger={detay.toplamMasraf} taban={BRUT} />
            </dd>
          </div>
        </dl>
        <details className="mt-4">
          <summary className={`${buton("ikincil")} cursor-pointer list-none`}>
            <Ikon ad="duzenle" />
            Düzenle
          </summary>
          <div className="mt-3">
            <EtkinlikFormu action={etkinlikGuncelleAction.bind(null, c.id)} etkinlik={c} dugme="Kaydet" />
          </div>
        </details>
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Katılımcı Ekle</h2>
        {/* Tamamlanmış kongreye kayıt engellenmez; yalnız bilgidir (§5.25 (o)). */}
        {durum === "tamamlandi" && (
          <p data-geriye-donuk className="mb-3 rounded-lg bg-information-bg px-3 py-2 text-sm text-information">
            Bu kongre tamamlandı; geriye dönük kayıt giriyorsunuz.
          </p>
        )}
        <KatilimciSecici
          congressId={c.id}
          deger={secilen && !secilen.kayitli ? secilen.id : ""}
          secenekler={secenekler.map((d) => ({
            id: d.id,
            etiket: d.fullName,
            ayrinti: [d.clinic, d.specialty, d.region].filter(Boolean).join(" · ") || undefined,
            arama: [d.clinic, d.specialty, d.region].filter(Boolean).join(" "),
          }))}
        />

        {secilen && (
          <div className="mt-4 space-y-3">
            {!secilen.kayitli && (
              <div data-destek-kutusu className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <p className="font-medium text-slate-900">
                  {[secilen.fullName, secilen.clinic, secilen.specialty, secilen.region].filter(Boolean).join(" · ")}
                </p>
                <p>
                  {yil} yılında {formatSayi(secilen.yillik)} kongre katılımı (yurt dışı {formatSayi(secilen.yurtdisi)}).
                </p>
                {kontenjanDolu && (
                  <p className="mt-1 font-medium text-critical">
                    Kontenjan dolu. {yonetici ? "Kayıt aşım gerekçesiyle yapılabilir." : "Bu kaydı yalnız yönetici gerekçeyle yapabilir."}
                  </p>
                )}
              </div>
            )}
            <KatilimEkleme
              key={`${secilen.id}:${secilen.kayitli}`}
              action={katilimEkleAction.bind(null, c.id)}
              kayitli={secilen.kayitli ? secilen.fullName : null}
              className="grid gap-3 sm:grid-cols-3"
            >
              <input type="hidden" name="doctorId" value={secilen.id} />
              {(
                [
                  ["registrationFee", "Kayıt ücreti"],
                  ["accommodationFee", "Konaklama"],
                  ["transportFee", "Ulaşım"],
                ] as const
              ).map(([ad, etiket]) => (
                <div key={ad} className="text-sm">
                  <label htmlFor={`katilim-${ad}`} className={SUZGEC_ETIKETI}>
                    {tabanli(etiket, BRUT)}
                  </label>
                  <input id={`katilim-${ad}`} name={ad} inputMode="decimal" placeholder="0,00" className={KUTU} />
                </div>
              ))}
              <div className="text-sm sm:col-span-3">
                <label htmlFor="katilim-gerekce" className={SUZGEC_ETIKETI}>
                  Gerekçe
                </label>
                <textarea id="katilim-gerekce" name="reason" required maxLength={GEREKCE_AZAMI} rows={2} className={`w-full ${KONTROL_COK_SATIR}`} />
              </div>
              <div className="sm:col-span-3">
                <button type="submit" className={buton("birincil", { form: true })}>
                  <Ikon ad="yeni" />
                  Katılımcıyı Kaydet
                </button>
              </div>
            </KatilimEkleme>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Katılımcılar</h2>
        <div className="tablo-kutusu">
          <table className="veri-tablosu" aria-label="Katılımcılar">
            <thead>
              <tr>
                <th>Doktor</th>
                <th className="sayi">{tabanli("Kayıt", BRUT)}</th>
                <th className="sayi">{tabanli("Konaklama", BRUT)}</th>
                <th className="sayi">{tabanli("Ulaşım", BRUT)}</th>
                <th className="sayi">{tabanli("Toplam", BRUT)}</th>
                <th>Gerekçe</th>
                <th className="oncelik-dusuk">Kaydeden</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {katilimcilar.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-sm text-slate-500">
                    Henüz katılımcı yok.
                  </td>
                </tr>
              )}
              {katilimcilar.map((k) => (
                <tr key={k.id} data-katilim={k.id}>
                  <td className="font-medium text-slate-900">
                    {k.doktor}
                    {k.klinik && <span className="block text-xs font-normal text-slate-500">{k.klinik}</span>}
                  </td>
                  <td className="sayi">
                    <Tutar deger={k.registrationFee} taban={BRUT} baslikta />
                  </td>
                  <td className="sayi">
                    <Tutar deger={k.accommodationFee} taban={BRUT} baslikta />
                  </td>
                  <td className="sayi">
                    <Tutar deger={k.transportFee} taban={BRUT} baslikta />
                  </td>
                  <td className="sayi">
                    <Tutar deger={k.toplam} taban={BRUT} baslikta />
                  </td>
                  <td className="max-w-72 text-sm">
                    {k.reason}
                    {k.limitOverrideReason && <span className="mt-1 block text-xs text-critical">Aşım gerekçesi: {k.limitOverrideReason}</span>}
                  </td>
                  <td className="oncelik-dusuk text-xs text-slate-500">
                    {k.kaydeden ?? "—"}
                    <span className="block">{formatDateTime(k.createdAt)}</span>
                  </td>
                  <td>
                    {k.iptal ? (
                      <>
                        <StatusChip ton="hata">İptal</StatusChip>
                        <span className="mt-1 block text-xs text-slate-500">
                          {k.iptal.eden ?? "—"} · {formatDateTime(k.iptal.zaman)} · {k.iptal.gerekce}
                        </span>
                      </>
                    ) : (
                      <details>
                        <summary className={`${buton("metin")} cursor-pointer list-none`}>
                          <Ikon ad="iptalEt" />
                          İptal et
                        </summary>
                        <IslemFormu action={katilimIptalAction.bind(null, k.id, c.id)} className="mt-2 w-64 space-y-2">
                          <label htmlFor={`iptal-${k.id}`} className={SUZGEC_ETIKETI}>
                            İptal gerekçesi
                          </label>
                          <textarea id={`iptal-${k.id}`} name="gerekce" required maxLength={GEREKCE_AZAMI} rows={2} className={`w-full ${KONTROL_COK_SATIR}`} />
                          <button type="submit" className={buton("uyari")}>
                            <Ikon ad="iptalEt" />
                            Katılımı iptal et
                          </button>
                        </IslemFormu>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
