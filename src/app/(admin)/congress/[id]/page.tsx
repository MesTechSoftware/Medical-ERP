import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Card, StatusChip } from "@/components/ui";
import { Ikon } from "@/components/Ikon";
import { IslemFormu } from "@/components/Sonuc";
import { Tutar } from "@/components/Tutar";
import { SuzgecAlani, SUZGEC_ETIKETI } from "@/components/liste/SuzgecAlani";
import { KONTROL_COK_SATIR, KONTROL_TEK_SATIR, buton } from "@/components/stil";
import { formatDateTime, formatGun, formatSayi } from "@/lib/format";
import { kongreOturumu } from "@/lib/kongre/erisim";
import { BILDIRIM_METNI, etkinlikYili, YILLIK_SINIR, YURTDISI_SINIR } from "@/lib/kongre/kural";
import { etkinlikDetayi, katilimciSecenekleri, secilenDoktorBilgisi } from "@/lib/kongre/sorgu";
import { ilk, kimlik, type Parametreler } from "@/lib/liste/parametreler";
import { GEREKCE_AZAMI } from "@/lib/sonuc";
import { BRUT, tabanli } from "@/lib/taban";
import { etkinlikGuncelleAction, katilimEkleAction, katilimIptalAction } from "../actions";
import { EtkinlikFormu } from "../EtkinlikFormu";

export const metadata: Metadata = { title: "Bilimsel Toplantı" };

const KUTU = `w-full ${KONTROL_TEK_SATIR}`;

/**
 * Etkinlik detayı (KARARLAR §5.24): bilgiler (düzenlenir), bildirim rozeti, katılımcı ekleme ve katılımcı tablosu.
 * Doktor seçimi adres parametresidir (`?doktor=`): seçilince etkinliğin yılındaki destek sayıları kutuda görünür.
 * Seçicide yalnız ad, klinik, uzmanlık ve bölge vardır — ciro/bakiye yoktur (§5.24 (n)).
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
  const [secenekler, secilen] = await Promise.all([katilimciSecenekleri(), doktorId ? secilenDoktorBilgisi(doktorId, yil) : null]);
  const yonetici = session.user.role === "YONETICI";
  const yillikDolu = secilen !== null && secilen.yillik >= YILLIK_SINIR;
  const yurtdisiDolu = secilen !== null && c.isAbroad && secilen.yurtdisi >= YURTDISI_SINIR;
  const kontenjanDolu = c.quota !== null && detay.aktifKatilimci >= c.quota;

  return (
    <div className="space-y-4">
      <PageHeader
        title={c.name}
        description={`${formatGun(c.startDate)}${c.endDate.getTime() !== c.startDate.getTime() ? ` – ${formatGun(c.endDate)}` : ""} · ${c.location} · ${c.isAbroad ? "Yurt dışı" : "Yurt içi"}`}
        action={
          <Link href="/congress" className={buton("metin")}>
            <Ikon ad="geri" />
            Bilimsel Toplantılar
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
          <div>
            <dt className="text-slate-500">Bildirim tarihi</dt>
            <dd>{c.notificationDate ? formatGun(c.notificationDate) : "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Bildirim referans no</dt>
            <dd>{c.notificationRef ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Bildirim durumu</dt>
            <dd>{detay.bildirim ? <StatusChip ton="uyari">{BILDIRIM_METNI[detay.bildirim]}</StatusChip> : "Zamanında girildi"}</dd>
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
        <p className="mb-3 rounded-lg bg-information-bg px-3 py-2 text-sm text-information">
          Yönetmeliğe göre bir sağlık meslek mensubu yılda tüm firmalardan toplam 4 destek alabilir; diğer firmaların verdiği
          destekler bu sistemde görünmez.
        </p>
        <form method="get" action={`/congress/${c.id}`} className="flex flex-wrap items-end gap-2" aria-label="Katılımcı seç">
          <SuzgecAlani id="katilimci-doktor" etiket="Doktor">
            <select id="katilimci-doktor" name="doktor" defaultValue={secilen?.id ?? ""} className={`min-w-72 ${KONTROL_TEK_SATIR}`}>
              <option value="">Seçin</option>
              {secenekler.map((d) => (
                <option key={d.id} value={d.id}>
                  {[d.fullName, d.clinic, d.specialty, d.region].filter(Boolean).join(" · ")}
                </option>
              ))}
            </select>
          </SuzgecAlani>
          <button type="submit" className={buton("ikincil")}>
            <Ikon ad="ileri" />
            Seç
          </button>
        </form>

        {secilen && (
          <div className="mt-4 space-y-3">
            <div data-destek-kutusu className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <p className="font-medium text-slate-900">
                {[secilen.fullName, secilen.clinic, secilen.specialty, secilen.region].filter(Boolean).join(" · ")}
              </p>
              <p>
                {yil} yılında firmanızdan {formatSayi(secilen.yillik)} destek (yurt dışı {formatSayi(secilen.yurtdisi)}). Yönetmelik
                sınırı: {YILLIK_SINIR} / {YURTDISI_SINIR}.
              </p>
              {(yillikDolu || yurtdisiDolu || kontenjanDolu) && (
                <p className="mt-1 font-medium text-critical">
                  {[kontenjanDolu && "Kontenjan dolu.", yillikDolu && "Yıllık sınıra ulaşıldı.", yurtdisiDolu && "Yurt dışı sınırına ulaşıldı."]
                    .filter(Boolean)
                    .join(" ")}{" "}
                  {yonetici ? "Kayıt aşım gerekçesiyle yapılabilir." : "Bu kaydı yalnız yönetici gerekçeyle yapabilir."}
                </p>
              )}
            </div>
            <IslemFormu action={katilimEkleAction.bind(null, c.id)} className="grid gap-3 sm:grid-cols-3" basariMetni="Katılımcı eklendi.">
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
              <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-3">
                <input type="checkbox" name="specialtyDeclared" required className="mt-1" />
                Toplantı, katılımcının uzmanlık veya görev alanıyla ilgilidir.
              </label>
              <div className="sm:col-span-3">
                <button type="submit" className={buton("birincil", { form: true })}>
                  <Ikon ad="yeni" />
                  Katılımcıyı Kaydet
                </button>
              </div>
            </IslemFormu>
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
                    {k.limitOverrideReason && <span className="mt-1 block text-xs text-critical">Sınır aşımı gerekçesi: {k.limitOverrideReason}</span>}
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
