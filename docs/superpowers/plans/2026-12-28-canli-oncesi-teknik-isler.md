# Canlı öncesi teknik işler (T1–T8) — uygulama planı

Tarih: 28.12.2026 · Dal: `asama1/canliya-hazirlik` · Durum: **onaylandı (28.12.2026), uygulanıyor**
Girdi: `docs/IS_ZEKASI_OZETI.md`, `docs/IS_ZEKASI_ANALIZI.md` (özellikle §G)
Bu dosya plan sınıfıdır, karar üretmez. §3'teki ekler taslaktır; onaysız `KARARLAR.md`'ye işlenmez.

## 1. Açık sorular ve öneriler

Cevap gelmezse öneriyle ilerlenmez; ilgili iş bekler. "Bekletir" sütunu hangi işin durduğunu gösterir.

| # | Soru | Önerim | Bekletir |
|---|---|---|---|
| S1 | Satış ve iade aynı dosyada mı? | Aynı dosya, tutarlar artı, "İşlem Tipi" sütunu. Zirve denemesi ayrı dosya isterse değişir | T2 |
| S2 | 7 gün uyarısı iadeye de uygulansın mı? | Müşavir cevaplayana kadar hayır; yalnız sevkiyata uygulanır | Bekletmez |
| S3 | Taban altı satış onaya mı düşsün, hiç girilmesin mi? | **Yönetici onayına düşsün** (belgedeki öneri; isteminde aksi yok) | T4 |
| S4 | Kargo/ofis rolü (`OPERASYON`) sipariş girerken tabanı görsün mü? | Hayır. Fiyat listelerini bugün de yalnız yönetici görüyor | T4 |
| S5 | Eski yüzdelik sınır (`iskontoTavani`) ne olsun? | Yeni siparişte kaldırılsın; eski onay kayıtları okunabilir kalsın | T4 |
| S6 | Cari takibi kapalıyken vade günü ve kredi limiti görünsün mü? | Vade günü kalsın, kredi limiti gizlensin, kayıtlı değer silinmesin | T3 |
| S7 | Modül anahtarı kodda durduğu için aynı sürümü kullanan demo da kapanır. Kabul mü? | Evet, demo da kapalı olsun; satışta gösterilen ile teslim edilen aynı olur | T3 |
| S8 | Yedek nereye kopyalanacak? | Türkiye'de, sunucudan ayrı sağlayıcıda SFTP ya da S3 uyumlu bir alan | T5 |
| S9 | Yedek hatası kime, nasıl bildirilecek? | Sunucudaki `cron` e-postası, tek sorumlu kişiye | T5 |
| S10 | Şifre çözme anahtarını kim saklayacak? | Sunucu dışında iki ayrı kopya: sen ve belirlediğin ikinci kişi | T5 |
| S11 | Canlı kurulum Coolify mı, compose mu? | **29.12.2026 (ürün sahibi): Coolify.** Kurulumu dağıtımdan sorumlu kişiyle yapılacak — RUNBOOK §2.5 | T5, T6 |
| S12 | Demo kendiliğinden güncellenmeye devam etsin mi? | Evet, açık bir ortam ayarıyla | T6 |
| S13 | Müşteri hangi kargo firmalarıyla çalışıyor? Her birinden bir gerçek takip no gerekir | **29.12.2026 (ürün sahibi): Yurtiçi Kargo kabul edilir; başka firma talep gelince eklenir** | T8 |
| S14 | Dosya başlıkları (ör. KDV açıklamalı "Tutar") anlaşılır mı? | Zirve denemesinde bakılır | Bekletmez |

## 2. §G doğrulaması: farklı ya da eksik çıkanlar

Aşağıda yazmayan §G iddiaları okuduğum kodda doğrulandı. Test, derleme ya da lint çalıştırmadım; bulgular kod okumasına dayanır.

| §G | Kodda görülen | Plana etkisi |
|---|---|---|
| G1 "Dokunulacak" | Eksik: `exports/DisaAktarimFormu.tsx` (kart pasif, "seçilemez" metni) ve `e2e/admin/disa-aktarim.spec.ts` | T1'e eklendi |
| G1 Tuzak 1 (kart etkilenir) | **Kısmen farklı.** Kart ve "Tümünü Kopyala" alanları adıyla okuyor; yeni sütun kendiliğinden görünmez | Yalnız regresyon testi yeter |
| G2 | Asıl risk yazılmamış: kart `faturaHazirlik({ sevkiyatId })` kullanıyor; iadeler bu yola karışmamalı | T2'de iade yalnız dönem yolunda |
| G2 | Eksik fatura bilgisi uyarısı yalnız sevkiyatı olan carilere bakıyor | T2'de yalnız iadesi olanlar da katılır |
| G4 "Dokunulacak" | Eksik: `urun.ts` (`varsayilanListeFiyatiYaz`), `products/actions.ts` (iş hatasını yakalamıyor), `satir-tutarlari.ts`, `policy.ts`, `onay-listesi/sorgu.ts`, `approvals/OnayPaneli.tsx` | T4'e eklendi |
| G4 Tuzak 4 ("14 dosya") | Sayım tanıma bağlı: `ISKONTO_TAVANI` 12 kod/test dosyasında, ayrıca belgelerde geçiyor | Etkisi yok |
| G4 | Onay kaydı parametre saklamıyor; yönetici hangi satırın tabanın altında olduğunu göremez | Onay paneline bölüm eklenir |
| G5 "`riskBilgileri()` sipariş ve sevkiyatta" | Ayrıca iki sipariş formunun önizlemesinde (`orders/actions.ts`, `my-orders/actions.ts`) | Kapatma fonksiyonun içinde, tek yerde |
| G5 | Eksik işlem: vade tarihi değiştirme (`changeDueDate`) | T3'e eklendi |
| G5 | Eksik: dashboard sayfa şeridi (`gorunurOzetler`) kapalı modülü süzmüyor; satıcı performans tablosunda "Tahsilat" sütunu var | T3'e eklendi |
| G5 | Kredi limiti formdan kaldırılırsa kayıt sırasında boş okunup **silinir** | T3'te korunur, testi yazılır |
| G5 | Karar §1.3 (12) cari bakiye ve tahsilatı **çekirdek** sayıyor | Karar eki bu maddeyi de değiştirir |
| G6 T5 | Uygulama imajında `pg_dump` yok; yedek konteyner içinden çalışmaz | Betik sunucuda çalışır |
| G6 T5 | "Doğrulama" yalnız arşiv listesini okuyor, geri yüklemiyor | Geri yükleme provası ayrı adım |
| G6 T8 | Yönetim ekranı yok ✔. `referans.ts` var olan firmayı güncellemiyor | Adres seed'le değil, veri işiyle girilir |

## 3. Karar eki taslakları

K-A, K-B ve K-C 28.12.2026'da onaylandı, `KARARLAR.md` §5.26'ya işlendi (S1, S3, S4, S5 öneriyle kapandı). K-D 29.12.2026'da ürün sahibince öneriyle onaylandı; `KARARLAR.md`'ye T3 başlarken işlenir (kod o güne kadar değişmez). S6 ve S7 de öneriyle kapandı. K-E taslaktır.

**K-A · K-4 §(6)-b — T1, T2**
> **✅ Ek (tarih · ürün sahibi kararı) — K-4 genel dosya düzeni kodda durur.**
> · "Kodda standart şablon yazılmaz" hükmü değişir: `sablonTanimi` boşsa fatura hazırlık veri seti kendi başlıklarıyla verilir. Tanım varsa tanım geçerlidir.
> · Dosyaya muhasebe cari kodu eklenir. Bu alan C-2'deki "salt kayıt" niteliğini sistem içinde korur; yalnız dışarıdaki programın eşlemesi için verilir. Boşsa bilgi uyarısı çıkar, dosya durmaz.
> · Dönemin iadeleri aynı dosyada "İade" işlem tipiyle ve artı tutarla yer alır. İade no ve sipariş no yazılır; sevkiyat no yazılmaz.
> · Program adı koda ve şemaya girmez.

**K-B · K-4 müşteri beyanı — T1**
> **✅ Ek (tarih · ürün sahibi kararı) — K-4 müşteri beyanı güncellendi.** 17.08.2026 tarihli "muhasebe programı kullanılmıyor" beyanı geçersizdir: ilk müşteri muhasebe programı kullanır ve faturayı oradan keser. Sistem mali belge üretmez; bu hüküm değişmez.

**K-C · A-10 — T4**
> **✅ Ek (tarih · ürün sahibi kararı) — A-10 en düşük satış fiyatı.**
> · Fiyat listesi satırına isteğe bağlı en düşük satış fiyatı girilir (KDV hariç, 4 ondalık). Liste fiyatını aşamaz.
> · Birim fiyat bu değerin altındaysa sipariş yönetici onayına düşer. Eşitlik geçer; boş değer denetlenmez; bedelsiz satır etkilenmez.
> · Değer yalnız `YONETICI`'ye görünür. Diğer rollere sınırın tutarı bildirilmez.
> · Yüzdelik iskonto sınırının (`pricing.iskontoTavani`) yerine geçer. Eski `ISKONTO_TAVANI` onay kayıtları geçerli ve okunabilir kalır.

**K-D · X-11 ve §1.3 (12) — T3**
> **✅ Ek (tarih · ürün sahibi kararı) — cari takibi kapatılabilir modüldür.**
> · Cari bakiye ve tahsilat §1.3 (12)'deki çekirdek listesinden çıkar; `modules.receivables` anahtarına bağlanır ve kapalı teslim edilir.
> · Kapalıyken tahsilat, bakiye, risk, kredi limiti, vade farkı, ters kayıt, vade değişikliği, açılış bakiyesi ve ilgili dışa aktarımlar hiçbir rolde görünmez ve çalışmaz.
> · Sevkiyat ve iade cari hareket yazmaya devam eder.
> · Sonradan açılırsa eski bakiye kullanılmaz: açılış günü için her cariye, o güne kadarki sistem bakiyesini gerçek bakiyeye getiren açılış kaydı girilir. Bu yapılmadan modül açılmaz.

**K-E · C-1, K-8, D-3 — kod bekletmez**
> **✅ Ek (tarih · ürün sahibi kararı) — e-belge modülü ticarileşme şartı değildir.** İlk müşteri faturasını muhasebe programından kestiği için C-1 revizyon 2'deki "ikinci müşteriden önce hazır olmalıdır" şartı ve K-8'deki karşılığı kalkar. Kargo modülünün e-belgeden sonra gelme sırası (D-3) da kalkar; sıra müşteri ihtiyacına göre belirlenir.

`YOL_HARITASI.md` §5.4 ve Faz 4 açılma koşulu aynı turda güncellenir.

## 4. Ortak çalışma kuralları

- Her işte sıra: ek onayı → `KARARLAR.md` ve `KABUL_KRITERLERI.md` → kırmızı test → kod → yeşil test → commit.
- Kod yazmadan önce ilgili Next.js rehberi `node_modules/next/dist/docs/` altında okunur.
- Tutar yalnız `hesaplaSatirTutarlari()`, satış ve iade kümesi yalnız `sayilanBelgeler`.
- Kapı: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:integration`, ilgili e2e. Kriter değişince `npm run izlenebilirlik`.
- `docker-compose.yml` ve `ERP_ANALIZ_PAKETI.md` değişmez, commit'e girmez. Commit'te Claude imzası yok.
- Her iş ayrı commit'tir.

**Sıra:** T1 → T2 → T4 → T3 → T5 → T6 → T8 → T7.
Muhasebe programı denemesi 29.12.2026'da durak olmaktan çıktı (§7).

---

## 5. T1 — Genel satış dosyası

**Amaç:** Ek ayar yapılmadan fatura hazırlık dosyası iner. **Ön koşul:** K-A, K-B.

**Değişecekler**
- `src/lib/disa-aktarim.ts`: `FATURA_KOLONLARI`, `faturaHazirlik` (cari seçimine `accountingCode`), yeni `eksikMuhasebeKoduUyarisi`
- `src/app/(admin)/exports/actions.ts`: `FATURA_SABLONU_TANIMSIZ` engeli kalkar
- `src/app/(admin)/exports/page.tsx`, `DisaAktarimFormu.tsx`: `faturaSablonuVar` ve pasif kart kalkar
- `src/lib/sonuc.ts`, `sozluk.ts`: `FATURA_SABLONU_TANIMSIZ` çıkar, `MUHASEBE_KODU_EKSIK` (bilgi) girer
- `src/lib/policy.ts`: yalnız açıklama; değer `null` kalır

**Veri yapısı:** Şema değişmez. Yeni sütun: `MUHASEBE_CARI_KODU` ("Muhasebe Cari Kodu"). Tanım yoksa veri seti olduğu gibi, varsa `sablonUygula` ile yazılır; ayrı bir "genel şablon" nesnesi açılmaz.

**Görevler**
1. [x] K-A ve K-B'yi işle; K-4-1, K-4-3 ve D-5-3 kriterlerini güncelle, yeni kriteri ekle.
2. [x] `disa-aktarim.itest.ts` içindeki "şablon tanımsızken dosya verilmez" testini tersine çevir; yeni testleri yaz, kırmızı gör.
3. [x] Sütunu ve uyarıyı ekle, engeli kaldır. 7 gün ve eksik bilgi uyarıları tanımsız hâlde de çalışsın.
4. [x] Ekranı ve e2e beklentisini güncelle.

**Kabul kriterleri**
- Tanım yokken dosya iner ve dışa aktarım kütüğüne yazılır.
- Tanım varken çıktı bugünküyle aynıdır.
- Kodu boş cari varsa bilgi uyarısı çıkar, dosya yine iner.
- Kart ve kopyalama metni değişmez.
- Yeni bir cari dosyası eklenmez; doktor listesinde kod zaten var.

**Testler:** `disa-aktarim.itest.ts` (tanımlı/tanımsız, kod dolu/boş, kütük), `fatura-karti-metni.test.ts` (regresyon), `policy.test.ts`, `e2e/admin/disa-aktarim.spec.ts`.
**Riskler:** Başlıklar muhasebe programında eşlenmeyebilir; denemede görülür.
**Geri alma:** Commit geri alınır; veri değişmez.

## 6. T2 — İadelerin dosyaya girmesi

**Amaç:** Dönemin iadeleri ayırt edilir biçimde aynı dosyada. **Ön koşul:** T1, S1.

**Değişecekler**
- `src/lib/disa-aktarim.ts`: `faturaHazirlik` (yalnız dönem yolu), `FATURA_KOLONLARI`, `eksikFaturaBilgisiUyarisi`, `eksikMuhasebeKoduUyarisi`
- `DisaAktarimFormu.tsx`: açıklama metni

**Veri yapısı:** Şema değişmez. Yeni sütunlar: `ISLEM_TIPI` (Satış / İade), `BELGE_TARIHI`, `BELGE_NO`. Satışta belge no sevkiyat no, iadede iade no'dur. Sipariş no ikisinde de yazılır; iadede sevkiyat alanları boş kalır.

**Görevler**
1. [x] Kriterleri ekle (K-4 altında).
2. [x] Testleri yaz, kırmızı gör.
3. [x] İade satırlarını `sayilanBelgeler.iadeSatiri` ve `ReturnNote.createdAt` ile oku.
4. [x] Tutarları **iade belgesi başına** `hesaplaSatirTutarlari()` ile hesapla; KDV `ReturnNoteItem.vatRate`, birim fiyat sipariş satırından.
5. [x] Uyarıları yalnız iadesi olan carileri de kapsayacak biçimde genişlet; 7 gün uyarısı sevkiyatla sınırlı kalsın.

**Kabul kriterleri**
- İade belgesinin dosyadaki toplamı, yazdığı cari alacakla kuruşu kuruşuna aynıdır.
- Fiyat listesi sonradan değişse de iade tutarı değişmez.
- İstanbul günü sınırındaki sevkiyat ve iade aynı döneme düşer.
- Kısmi sevkiyatlı siparişin iadesinde sevkiyat no boştur.
- Bedelsiz satırın iadesi dosyaya girmez.
- Fatura Hazırlık Kartı'nda iade görünmez.

**Testler:** `disa-aktarim.itest.ts`: yukarıdaki her madde; 23.59 ve 00.00 İstanbul sınırı; farklı KDV oranlı iade; yalnız iadesi olan cari.
**Riskler:** Program artı tutarlı iadeyi satış sanabilir; denemenin 4. sorusu bunu ölçer.
**Geri alma:** Commit geri alınır; dosya yalnız satışa döner.

## 7. Muhasebe programı denemesi — durak kalktı

**29.12.2026 (ürün sahibi):** Bu deneme işleri bekletmez. Sistem uygun dosyayı üretir; programda denemeyi müşteri yapar. Aşağıdaki sorular müşteri denemesinin kontrol listesidir; olumsuz sonuç ayrı iş olur.

Ben uydurma veriyle dosyayı üretirim: **3 cari, 5 satış satırı, 1 iade**. Gerçek müşteri verisi kullanılmaz. Denemeyi sen ya da müşavir programda yapar.

| # | Soru | Olumsuzsa |
|---|---|---|
| 1 | Sütunlar elle düzeltilmeden eşleniyor mu? | Başlık ya da sütun düzeltmesi, T1'e ek |
| 2 | Cari, muhasebe koduyla doğru kartı buluyor mu? | Kod biçimi ya da ek sütun (ör. cari tipi) |
| 3 | Matrah, KDV ve toplam kuruşu kuruşuna aynı mı? | Fark kaynağı bulunmadan ilerlenmez |
| 4 | İade doğru tarafa yazılıyor mu? | Ayrı dosya ya da eksi tutar (S1) |
| 5 | Kayıt e-Fatura olarak gönderilebiliyor mu? | "Yalnız kayıt" ise kapsam yeniden konuşulur |

Beş cevap ve kullanılan program sürümü gelince bu bölüme yazılır.

- [x] Deneme dosyası üretildi (28.12.2026, depo dışında `zirve-denemesi/` klasörü)
- [ ] Müşteri denemesinin sonucu: *bekleniyor*

## 8. T4 — En düşük satış fiyatı

**Amaç:** Belirlenen fiyatın altındaki satış yönetici onayına düşer. **Ön koşul:** K-C, S3–S5. Planın tek veritabanı değişikliğidir.

**Değişecekler**
- Şema: `prisma/schema.prisma` ve yeni migration
- Fiyat: `src/lib/fiyat.ts` (`listedenFiyatlar`, `cozumleBirimFiyat`), `fiyat-listesi.ts` (`fiyatSatiriDenetle`, `fiyatSatiriYaz`), `urun.ts` (`varsayilanListeFiyatiYaz`)
- Kural: `siparis-giris.ts` (`siparisAc`), `onay-blogu.ts` (`BlokKuralKodu`), `sevkiyat.ts` (son blok denetimi), `sonuc.ts`, `sozluk.ts`
- Eski kural: `policy.ts` (`iskontoTavani`) ve `satir-tutarlari.ts` (`iskontoTavaniAsimi`) çıkar
- Ekran: `price-lists/actions.ts`, `price-lists/[id]/page.tsx`, `products/actions.ts`, `shipping/BekleyenTablosu.tsx`, `onay-listesi/sorgu.ts`, `approvals/OnayPaneli.tsx`
- İçe aktarım: `ice-aktarim/fiyat-listesi.ts` (isteğe bağlı sütun)

**Veri yapısı**
- `PriceListItem.floorPrice`: isteğe bağlı, `listPrice` ile aynı ondalık türü.
- Kısıt: `floorPrice IS NULL OR (floorPrice > 0 AND floorPrice <= listPrice)`.
- Yeni kural kodu: `TABAN_FIYAT` (onay bloğu). Parametresi **yalnız ürün adıdır**.
- Yeni hata kodu: `LISTE_FIYATI_TABAN_ALTI` (yalnız yönetici ekranlarında).
- `ISKONTO_TAVANI` okuma tarafında kalır: ad sözlüğü ve sevkiyat denetimi.

**Görevler**
1. [x] K-C'yi işle; A-10-1 ve A-10-4'ü değiştir, yeni A-10 kriterlerini ekle.
2. [x] Migration ve `kisitlar.itest.ts` testleri.
3. [x] Tabanı fiyat çözümlemesine ekle; seçilen satırın tabanı döner.
4. [x] `siparisAc`'ta yüzdelik kuralı tabanla değiştir; yönetici girerse mevcut düzendeki gibi aynı işlemde onaylanır.
5. [x] Sevkiyatta `TABAN_FIYAT` bekliyor ya da ret ise durdur; eski `ISKONTO_TAVANI` denetimi kalsın.
6. [x] Fiyat listesi formu, tablo, içe aktarım ve denetim kaydı (önceki/sonraki; silme dahil).
7. [x] Ürün formu: liste fiyatı tabanın altına inerse açık mesajla ret; `updateProduct` iş hatasını yakalasın.
8. [x] Onay paneline "Tabanın altındaki satırlar": ürün, birim fiyat, güncel en düşük fiyat.
9. [x] `ISKONTO_TAVANI` testlerini yeni koda taşı; eski kaydın okunduğunu gösteren test bırak.

**Uygulama notu (28.12.2026):** Liste ekranında en düşük fiyat boş bırakılırsa kayıtlı değer korunur; kaldırmak için satır silinip yeniden eklenir. Aksi hâlde yalnız liste fiyatını güncellemek korumayı sessizce kaldırırdı.

**Kabul kriterleri**
- Tabana eşit fiyat geçer; bir kademe (0,0001) altı onaya düşer.
- Boş taban ve bedelsiz satır denetlenmez.
- Doktorun listesi, miktar baremi ve geçerlilik tarihi hangi satırı seçerse onun tabanı kullanılır.
- `SATICI` ve `OPERASYON`'a dönen hiçbir yanıtta taban değeri yoktur.
- Onaylanmadan sevk edilemez.
- Liste fiyatı üç yoldan da (liste ekranı, ürün formu, içe aktarım) tabanın altına yazılamaz.
- Eski `ISKONTO_TAVANI` kaydı onay ekranında adıyla görünür.

**Testler:** `kisitlar.itest.ts`, `fiyat.itest.ts`, `orders.itest.ts`, `onay-blogu.itest.ts`, `sevkiyat.itest.ts`, `ice-aktarim.itest.ts`, `policy.test.ts`. Ayrıca satıcı yanıtında tabanın geçmediğini denetleyen sızıntı testi; e2e: satıcı girer → yönetici onaylar → sevk.
**Riskler**
- Satıcı farklı fiyatları deneyerek tabanı tahmin edebilir. Tam önlenemez, kabul edilir.
- Onay panelindeki taban **günceldir**; sipariş sonrası değiştiyse farklı görünür. Panelde "güncel" yazar.
- Taban girilmemiş satırda koruma yoktur; kurulumda fiyat listesiyle birlikte girilir.

**Geri alma:** Kod geri alınır, boş kalabilen sütun durabilir. Sütunu silmek veri kaybettirir; ayrı migration ve yedek ister.

## 9. T3 — Cari takibini kapatma

**Amaç:** Kapalıyken bakiye ve tahsilat hiçbir rolde görünmez, adresten de açılmaz. **Ön koşul:** K-D, S6, S7 (29.12.2026'da verildi).

**Değişecekler**
- Anahtar: `policy.ts` (`modules.receivables: false`), `components/menu.ts` (`MODUL_SAYFALARI`, `gorunurOzetler`)
- Sayfa ve işlem (kapalıysa bulunamadı): `collections/page.tsx`, `collections/new/page.tsx`, `collections/actions.ts` (`recordCollection`, `cancelCollection`, `changeDueDate`), `doctors/actions.ts` (`addVadeFarki`, `reverseLedgerEntry`)
- Uyarı: `doctor-cari.ts` (`riskBilgileri`, `vadesiGecmisUyarisi` kapalıyken boş)
- Yönetim ekranları: `DoktorTablosu`, `DoktorPaneli`, `CariDetayi`, `CariHareketleri`, `CariFormu`, `CariDuzenle`, `DurumRozetleri`, dashboard, raporlar, `SaticiRaporTablosu`
- Temsilci ekranları: `my-doctors` tablo ve panel, `my-report` ("Tahsilatım" ve dönem tahsilatları)
- Ortak: `doktor-listesi/sutunlar.ts`, `DonemSecici.tsx` metni, ilgili `loading.tsx` iskeletleri
- Aktarım: `disa-aktarim-katalog.ts` ve `exports/actions.ts` (cari hareket, tahsilat), `ice-aktarim/index.ts` (açılış bakiyesi; şablon, yazma), `ice-aktarim/cari.ts` (kredi limiti sütunu)

**Veri yapısı:** Şema değişmez, kayıt silinmez. Bakiye ve risk okumaları kapalıyken hiç çalıştırılmaz; ekranda gizlemekle yetinilmez.

**Görevler**
1. [x] K-D'yi işle; §1.3, X-11, A-12 ve D-2 kriterlerine "modül açıkken" koşulunu ekle, kapalı hâl kriterlerini yaz.
2. [x] İki hâlin test düzenini kur: birim ve entegrasyonda `modulAcikMi` taklit edilir. e2e'de varsayılan koşu kapalı hâldir; açık hâl için geri alınan kongre koşusundaki yöntem (commit `a977f0e`) yeniden kullanılır.
3. [x] Sayfa ve işlemleri kapat; ardından menü ve sayfa şeridi.
4. [x] Uyarıları tek noktada kapat.
5. [x] Liste, panel, kart, dashboard ve raporlardan alanları çıkar.
6. [x] Kredi limiti gizliyken cari düzeltme kayıtlı limiti **korusun**.
7. [x] Aktarım türlerini kapat; adıyla gönderilen istek de reddedilsin.
8. [x] Sonradan açma adımlarını `RUNBOOK.md`'ye yaz.

**Kabul kriterleri**
- Üç rolde de menü, sayfa ve raporlarda tahsilat, bakiye, risk ve limit yoktur.
- `/collections` ve `/collections/new` adresleri bulunamadı döner; işlemler doğrudan çağrılınca hiçbir şey yazmaz.
- Sevkiyat ve iade cari hareket yazmaya devam eder; stok, prim ve ciro sonuçları açık hâldekiyle aynıdır.
- Limit ya da vade uyarısı hiçbir akışta çıkmaz.
- Cari düzeltilince kredi limiti değişmez.
- Açık hâlde bütün mevcut davranış korunur.

**Uygulama notu (29.12.2026):** Açık hâl e2e'si `npm run test:e2e:cari` ile koşar; modüle göre davranışı değişen spec'lerin hepsi iki hâlde de çalışır.

**Testler:** `modul.test.ts`, `menu` testleri, `collections.itest.ts`, `risk.itest.ts`, `cari.itest.ts`, `disa-aktarim.itest.ts`, `ice-aktarim.itest.ts`, `yetki.test.ts`; e2e kapalı hâl üç rolde, açık hâl ayrı koşuda.
**Riskler**
- En geniş iş; bir ekran atlanabilir. Kapalı e2e bütün menü sayfalarında "Tahsilat", "Bakiye", "Risk", "Kredi limiti" metinlerini arar.
- Denetim kaydındaki eski tahsilat olayları görünür kalır; kayıt değişmezdir.
- Açılış bakiyesiz yeniden açılırsa bakiyeler yanlış çıkar; K-D bunu yasaklar.

**Geri alma:** Canlı veri girilmeden anahtar `true` yapılır. Canlıda tahsilatsız dönem geçtiyse yalnız K-D'deki açılış yöntemiyle.

## 10. T5 — Yedek düzeni

**Amaç:** Günlük, şifreli, sunucu dışında, Türkiye'de yedek ve denenmiş geri dönüş. **Ön koşul:** S8–S11 (K-9 §A(3) yeterli, yeni ek yok).

**Değişecekler**
- `scripts/backup.ts`: doğrulamadan sonra şifrele, uzak hedefe kopyala, saklamayı uygula
- Yeni `src/lib/yedek-saklama.ts`: silinecek dosyaları seçen saf fonksiyon
- `docs/RUNBOOK.md` §1.2–§1.3, `.env.example`

**Veri yapısı:** Şema değişmez. Ortam ayarları: `YEDEK_ACIK_ANAHTAR` ve `YEDEK_HEDEF`. İkisi birlikte boşsa bugünkü yerel yedek alınır; yalnız biri doluysa betik hata verir.

**Görevler**
1. [x] Saklama testleri ve fonksiyonu: 14 gün + 8 hafta + 12 ay.
2. [x] Şifreleme (`age`, açık anahtarla) ve kopyalama (`rclone`). Kopya boyut ve özetle doğrulanır; şifresiz dosya silinir.
3. [x] Eski yedekler ancak yeni kopya doğrulandıktan sonra silinir.
4. [ ] Sunucuda: anahtar çifti sunucu dışında üretilir, `cron` ve hata e-postası kurulur. **Sunucuya erişim ayrıca onayını ister.**
5. [ ] Yapılandırma dosyalarını (`.env`, compose, Caddyfile) şifreli yedeğe ekle. *(Coolify'da bu dosyalar yok; ayarların yedeği RUNBOOK §2.5'te, kurulumda yapılır.)*
6. [ ] Geri yükleme provası: uzaktaki şifreli dosyadan **boş** sunucuya; satır sayıları karşılaştırılır, `RUNBOOK.md` tablosuna yazılır.

**Kabul kriterleri**
- Uzak hedefte yalnız şifreli dosya vardır; sunucuda çözme anahtarı yoktur.
- Herhangi bir adım başarısızsa betik hata koduyla biter ve bildirim gider.
- Uygulama, boş sunucuda uzak yedekten açılır ve satır sayıları tutar.

**Testler:** `yedek-saklama.test.ts` (ay ve yıl sınırı, eksik gün, tek yedek), `yedek-baglanti.test.ts` (mevcut), elle prova.
**Riskler:** Anahtar kaybolursa yedek açılamaz (iki kopya). Hatalı saklama yedek silebilir (önce listeleyen kuru çalıştırma). Konteyner yolunda yedek bellekte tutuluyor, 512 MB üstünde hata verir.
**Geri alma:** `cron` kapatılır, `npm run backup` yerel hâliyle çalışır. Uzaktaki dosyalara dokunulmaz.

## 11. T6 — Kontrollü veritabanı güncellemesi

**Amaç:** Canlıda doğrulanmış yedek olmadan güncelleme başlamaz; eksik şemayla uygulama açılmaz. **Ön koşul:** T5, S11, S12.

**Değişecekler**
- `docker/entrypoint.sh`: `OTOMATIK_MIGRATION=evet` ise bugünkü davranış; değilse yalnız `prisma migrate status`, bekleyen varsa açılmaz
- `docker-compose.demo.yml`, `.env.coolify.example`: demo için `OTOMATIK_MIGRATION=evet`
- Yeni `scripts/guncelle.ts` ve `npm run guncelle`: yedek al ve doğrula → migration uygula; yedek başarısızsa durur
- `docs/RUNBOOK.md` §2

**Veri yapısı:** Değişmez.

**Görevler**
1. [x] `guncelle` sırasını test et, yaz.
2. [x] Başlangıç betiğini değiştir; varsayılan **güvenli** taraf (kendiliğinden uygulamaz).
3. [ ] Coolify demosunda ayarı **dağıtımdan önce** gir; yoksa bekleyen migration'da demo açılmaz.
4. [x] Yerelde üç deneme: ayar açık, ayar kapalı ve güncel şema, ayar kapalı ve eksik şema.
5. [x] Canlı güncelleme ve geri dönüş adımlarını yaz.

**Kabul kriterleri**
- Yedek başarısızsa hiçbir migration uygulanmaz.
- Eksik şemada uygulama açılmaz ve günlükte neden yazar.
- Demo bugünkü gibi kendiliğinden güncellenir.

**Testler:** `guncelle` için birim test (yedek hatasında migration çağrılmaz); betik için üç elle deneme.
**Riskler:** Canlı imaj ile şema aynı sürümde olmalı; adımlar kısa kesinti ister. `Dockerfile` demo imajıdır; canlı imaj bu planda yok.
**Geri alma:** Betik commit'i geri alınır ya da `OTOMATIK_MIGRATION=evet` verilir. Uygulanmış migration geri sarılmaz; yedekten dönülür.

## 12. T8 — Kargo takip adresleri

**Amaç:** Müşterinin her firmasında takip bağlantısı doğru gönderiyi açar. **Ön koşul:** S13. Yönetim ekranı yok.

**29.12.2026:** Yalnız Yurtiçi Kargo yapıldı. Adres firmanın kendi sayfasından doğrulandı: sayfanın betiği takip numarasını `code` parametresinden okuyor. Elle veri girişi yerine referans seed ve bir migration kullanıldı; böylece demo ve canlı aynı adresi kendiliğinden alır. Gerçek bir gönderi numarasıyla **denenmedi**.

**Değişecekler:** Kurulumdaki `Carrier.trackingUrlTemplate` değerleri ve `docs/RUNBOOK.md`. Kod dosyası değişmez.
**Veri yapısı:** Var olan alan; adres içinde `{takip_no}` geçer.

**Görevler**
1. [x] Firma listesi: Yurtiçi Kargo. Gerçek takip numarası gelmedi.
2. [x] Adres firmanın kendi sitesinden bulundu; sayfa uydurma numarayla açıldı.
3. [x] Migration ile gelir; yalnız boş alan dolar.
4. [ ] İlk gerçek gönderide bağlantıyı kargo, yönetici siparişi ve temsilci siparişi ekranlarından aç.

**Kabul kriterleri:** Listedeki her firmada bağlantı doğru gönderiyi açar. Takip sayfası olmayan firmada ("Kurye", "Elden teslim") bağlantı çıkmaz.
**Testler:** `kargo.test.ts` (mevcut) yeterli; gerisi elle.
**Riskler:** Firma adresini değiştirebilir ya da numarayı bağlantıyla kabul etmeyebilir; o firmada alan boş kalır.
**Geri alma:** Alan önceki değerine döndürülür.

## 13. T7 — Dalı gönderme ve birleştirme

**Amaç:** Bütün testler yeşilken `main`'e birleştirme. **Gönderme ve birleştirme için ayrı ayrı onayın gerekir.**

**Değişecekler:** Kod yok. Gerekirse `PROJE_DURUMU.md` ve `YOL_HARITASI.md` durum satırları.
**Veri yapısı:** Değişmez. T4 migration'ı birleştirmeyle gelir; canlıya T6 yöntemiyle uygulanır.

**Görevler**
1. [x] Yerelde tam kapı ve `npm run build`.
2. [x] Commit listesini denetle: iki yasaklı dosya ve gizli bilgi yok.
3. [ ] **Onay 1** → dalı gönder, birleştirme isteği aç.
4. [ ] Otomatik testler yeşil olana kadar düzelt.
5. [ ] **Onay 2** → birleştir.

**Kabul kriterleri:** Otomatik testlerin tamamı bu dalda yeşil; iki cari takibi hâli de koşmuş; fark kapsam dışı dosya içermiyor.
**Testler:** CI'daki bütün adımlar.
**Riskler:** `main`'e bağlı bir demo dağıtımı varsa birleştirme onu tetikleyebilir; T6 ayarı önceden girilmiş olmalı. Dal uzun yaşarsa ilk CI koşusunda çok hata birikebilir; istersen T2'den sonra erken gönderilebilir (yine onayınla).
**Geri alma:** Birleştirme commit'i geri alınır; T4 sütunu veritabanında zararsız kalır.

## 14. Kapsam dışı

e-belge üretimi, kargo entegrasyonu, kargo firması yönetim ekranı, canlı Docker imajı, kongre modülünün durumu, iskonto raporu ve sipariş satırında taban saklama bu planda yoktur.
